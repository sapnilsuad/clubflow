import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

async function ensureAdmin(req) {
  if (!req.user.organization) return null;
  const [[organization]] = await pool.execute("SELECT * FROM organizations WHERE id=? LIMIT 1", [req.user.organization.id]);
  if (!organization) return null;
  if (organization.creator_id === req.user.id || req.user.position?.isAdmin) return organization;
  return null;
}

router.get("/mine", async (req, res) => {
  if (!req.user.organization) return res.json({ organization: null, positions: [], departments: [] });
  const orgId = req.user.organization.id;
  const [[organization]] = await pool.execute("SELECT id, name, description, creator_id, president_position_id FROM organizations WHERE id=? LIMIT 1", [orgId]);
  const [positions] = await pool.execute("SELECT p.* FROM positions p WHERE p.organization_id=? ORDER BY p.id", [orgId]);
  const [departments] = await pool.execute("SELECT d.* FROM departments d WHERE d.organization_id=? ORDER BY d.id", [orgId]);
  const [members] = await pool.execute("SELECT id,full_name,email,position_id,department_id FROM users WHERE organization_id=? ORDER BY full_name", [orgId]);
  const membersByPosition = new Map();
  const membersByDepartment = new Map();
  for (const member of members) {
    const entry = { _id: member.id, id: member.id, fullName: member.full_name, email: member.email };
    if (member.position_id) {
      if (!membersByPosition.has(member.position_id)) membersByPosition.set(member.position_id, []);
      membersByPosition.get(member.position_id).push(entry);
    }
    if (member.department_id) {
      if (!membersByDepartment.has(member.department_id)) membersByDepartment.set(member.department_id, []);
      membersByDepartment.get(member.department_id).push(entry);
    }
  }
  res.json({
    organization: organization ? { _id: organization.id, id: organization.id, name: organization.name, description: organization.description, creator: organization.creator_id, presidentPosition: organization.president_position_id } : null,
    positions: positions.map(p => ({ _id: p.id, id: p.id, name: p.name, parent: p.parent_id, department: p.department_id, isAdmin: !!p.is_admin, memberIds: membersByPosition.get(p.id) || [] })),
    departments: departments.map(d => ({ _id: d.id, id: d.id, name: d.name, headPosition: d.head_position_id, members: membersByDepartment.get(d.id) || [] }))
  });
});

router.post("/", async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2), description: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Organization name is required" });
  if (req.user.organization) return res.status(409).json({ message: "You already belong to an organization" });
  const [result] = await pool.execute("INSERT INTO organizations (name,description,creator_id) VALUES (?,?,?)", [parsed.data.name, parsed.data.description || null, req.user.id]);
  const orgId = result.insertId;
  const [presidentResult] = await pool.execute("INSERT INTO positions (name,organization_id,is_admin) VALUES ('President',?,TRUE)", [orgId]);
  await pool.execute("UPDATE organizations SET president_position_id=? WHERE id=?", [presidentResult.insertId, orgId]);
  await pool.execute("UPDATE users SET organization_id=?,position_id=? WHERE id=?", [orgId, presidentResult.insertId, req.user.id]);
  res.status(201).json({
    organization: { _id: orgId, id: orgId, name: parsed.data.name, description: parsed.data.description || null, creator: req.user.id, presidentPosition: presidentResult.insertId },
    president: { _id: presidentResult.insertId, id: presidentResult.insertId, name: "President", isAdmin: true }
  });
});

router.post("/positions", async (req, res) => {
  if (!(await ensureAdmin(req))) return res.status(403).json({ message: "Organization administrator required" });
  const parsed = z.object({ name: z.string().trim().min(2), parent: z.string().optional(), department: z.string().optional(), isAdmin: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Valid position name is required" });
  const [result] = await pool.execute("INSERT INTO positions (name,organization_id,parent_id,department_id,is_admin) VALUES (?,?,?,?,?)", [
    parsed.data.name, req.user.organization.id, parsed.data.parent || null, parsed.data.department || null, parsed.data.isAdmin || false
  ]);
  res.status(201).json({ position: { _id: result.insertId, id: result.insertId, name: parsed.data.name, parent: parsed.data.parent, department: parsed.data.department } });
});

router.patch("/positions/:id", async (req, res) => {
  if (!(await ensureAdmin(req))) return res.status(403).json({ message: "Organization administrator required" });
  const [[position]] = await pool.execute("SELECT * FROM positions WHERE id=? AND organization_id=? LIMIT 1", [req.params.id, req.user.organization.id]);
  if (!position) return res.status(404).json({ message: "Position not found" });
  const parsed = z.object({ name: z.string().trim().min(2).optional(), parent: z.string().nullable().optional(), department: z.string().nullable().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid position update" });
  await pool.execute("UPDATE positions SET name=COALESCE(?,name),parent_id=?,department_id=? WHERE id=?", [
    parsed.data.name || null,
    parsed.data.parent !== undefined ? parsed.data.parent || null : position.parent_id,
    parsed.data.department !== undefined ? parsed.data.department || null : position.department_id,
    position.id
  ]);
  res.json({ position: { _id: position.id, id: position.id, name: parsed.data.name || position.name } });
});

router.delete("/positions/:id", async (req, res) => {
  if (!(await ensureAdmin(req))) return res.status(403).json({ message: "Organization administrator required" });
  const [[position]] = await pool.execute("SELECT * FROM positions WHERE id=? AND organization_id=? LIMIT 1", [req.params.id, req.user.organization.id]);
  if (!position) return res.status(404).json({ message: "Position not found" });
  const [[memberCount]] = await pool.execute("SELECT COUNT(*) AS count FROM users WHERE position_id=?", [position.id]);
  if (memberCount.count) return res.status(409).json({ message: "Move assigned members before deleting this position" });
  const [[childCount]] = await pool.execute("SELECT COUNT(*) AS count FROM positions WHERE parent_id=?", [position.id]);
  if (childCount.count) return res.status(409).json({ message: "Remove reporting relationships before deleting this position" });
  await pool.execute("DELETE FROM positions WHERE id=?", [position.id]);
  res.json({ message: "Position deleted" });
});

router.post("/departments", async (req, res) => {
  if (!(await ensureAdmin(req))) return res.status(403).json({ message: "Organization administrator required" });
  const parsed = z.object({ name: z.string().trim().min(2), headPosition: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Valid department name is required" });
  const [result] = await pool.execute("INSERT INTO departments (name,organization_id,head_position_id) VALUES (?,?,?)", [parsed.data.name, req.user.organization.id, parsed.data.headPosition || null]);
  res.status(201).json({ department: { _id: result.insertId, id: result.insertId, name: parsed.data.name } });
});

router.post("/members", async (req, res) => {
  if (!(await ensureAdmin(req))) return res.status(403).json({ message: "Organization administrator required" });
  const parsed = z.object({ email: z.string().email(), position: z.string(), department: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Email and position are required" });
  const [[member]] = await pool.execute("SELECT * FROM users WHERE email=? LIMIT 1", [parsed.data.email.toLowerCase()]);
  if (!member) return res.status(404).json({ message: "User must register before being added" });
  if (member.organization_id && member.organization_id !== req.user.organization.id) return res.status(409).json({ message: "User belongs to another organization" });
  const [[position]] = await pool.execute("SELECT id FROM positions WHERE id=? AND organization_id=? LIMIT 1", [parsed.data.position, req.user.organization.id]);
  if (!position) return res.status(404).json({ message: "Position not found" });
  if (parsed.data.department) {
    const [[department]] = await pool.execute("SELECT id FROM departments WHERE id=? AND organization_id=? LIMIT 1", [parsed.data.department, req.user.organization.id]);
    if (!department) return res.status(404).json({ message: "Department not found" });
  }
  await pool.execute("UPDATE users SET organization_id=?,position_id=?,department_id=? WHERE id=?", [
    req.user.organization.id, position.id, parsed.data.department || null, member.id
  ]);
  res.json({ member: { id: member.id, fullName: member.full_name, email: member.email, position: position.id, department: parsed.data.department || null } });
});

export default router;
