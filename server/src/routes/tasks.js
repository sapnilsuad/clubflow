import { Router } from "express";
import { z } from "zod";
import { pool } from "../config/db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

function parseJson(value, fallback) {
  if (!value) return fallback;
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

async function isOrgAdmin(req) {
  if (!req.user.organization) return false;
  const [[organization]] = await pool.execute("SELECT creator_id FROM organizations WHERE id=? LIMIT 1", [req.user.organization.id]);
  return !!req.user.position?.isAdmin || organization?.creator_id === req.user.id;
}

function mapTask(row) {
  return {
    _id: row.id, id: row.id, organization: row.organization_id,
    title: row.title, description: row.description || "", deadline: row.deadline,
    priority: row.priority, status: row.status, creator: row.creator_id ? { _id: row.creator_id, id: row.creator_id, fullName: row.creator_name, email: row.creator_email } : null,
    parent: row.parent_id, allowSubtasks: !!row.allow_subtasks, required: !!row.required_subtask,
    assigneeType: row.assignee_type,
    assigneePosition: row.assignee_position_id
      ? { _id: row.assignee_position_id, id: row.assignee_position_id, name: row.assignee_position_name }
      : row.assignee_member_position_id
        ? { _id: row.assignee_member_position_id, id: row.assignee_member_position_id, name: row.assignee_member_position_name }
        : null,
    assigneeDepartment: row.assignee_department_id ? { _id: row.assignee_department_id, id: row.assignee_department_id, name: row.assignee_department_name } : null,
    assigneeMember: row.assignee_member_id ? { _id: row.assignee_member_id, id: row.assignee_member_id, fullName: row.assignee_member_name, email: row.assignee_member_email } : null,
    delegatedBy: row.delegated_by_id ? { _id: row.delegated_by_id, id: row.delegated_by_id } : null,
    delegatedPosition: row.delegated_position_id ? { _id: row.delegated_position_id, id: row.delegated_position_id } : null,
    submittedTo: row.submitted_to_id ? { _id: row.submitted_to_id, id: row.submitted_to_id } : null,
    submittedToPosition: row.submitted_to_position_id ? { _id: row.submitted_to_position_id, id: row.submitted_to_position_id } : null,
    delegationHistory: parseJson(row.delegation_history, []),
    reviews: parseJson(row.reviews, []),
    activity: parseJson(row.activity, []),
    attachments: parseJson(row.attachments, []),
    updatedAt: row.updated_at, createdAt: row.created_at
  };
}

async function findTask(id) {
  const [rows] = await pool.execute(`
    SELECT t.*,
      cu.full_name creator_name, cu.email creator_email,
      mu.full_name assignee_member_name, mu.email assignee_member_email,
      mp.id assignee_member_position_id, mp.name assignee_member_position_name,
      ap.name assignee_position_name, ad.name assignee_department_name
    FROM tasks t
    LEFT JOIN users cu ON cu.id=t.creator_id
    LEFT JOIN users mu ON mu.id=t.assignee_member_id
    LEFT JOIN positions mp ON mp.id=mu.position_id
    LEFT JOIN positions ap ON ap.id=t.assignee_position_id
    LEFT JOIN departments ad ON ad.id=t.assignee_department_id
    WHERE t.id=? LIMIT 1`, [id]);
  return rows[0] ? mapTask(rows[0]) : null;
}

async function canViewTask(req, task) {
  if (await isOrgAdmin(req)) return true;
  if (task.creator?.id === req.user.id || task.delegatedBy?.id === req.user.id) return true;
  if (task.assigneeType === "member" && task.assigneeMember?.id === req.user.id) return true;
  if (task.assigneeType === "position" && task.assigneePosition?.id === req.user.position?.id) return true;
  if (task.assigneeType === "department" && task.assigneeDepartment?.id === req.user.department?.id) return true;
  return false;
}

async function notify(userId, req, title, message, type, taskId) {
  if (!userId) return;
  await pool.execute("INSERT INTO notifications (user_id,organization_id,type,title,message,task_id) VALUES (?,?,?,?,?,?)", [
    userId, req.user.organization.id, type, title, message, taskId || null
  ]);
}

router.get("/", async (req, res) => {
  if (!req.user.organization) return res.json({ tasks: [] });
  const [rows] = await pool.execute(`
    SELECT t.*, cu.full_name creator_name, cu.email creator_email,
      mu.full_name assignee_member_name, mu.email assignee_member_email,
      mp.id assignee_member_position_id, mp.name assignee_member_position_name,
      ap.name assignee_position_name, ad.name assignee_department_name
    FROM tasks t
    LEFT JOIN users cu ON cu.id=t.creator_id
    LEFT JOIN users mu ON mu.id=t.assignee_member_id
    LEFT JOIN positions mp ON mp.id=mu.position_id
    LEFT JOIN positions ap ON ap.id=t.assignee_position_id
    LEFT JOIN departments ad ON ad.id=t.assignee_department_id
    WHERE t.organization_id=? ORDER BY t.updated_at DESC`, [req.user.organization.id]);
  const visible = [];
  for (const row of rows) {
    const task = mapTask(row);
    if (await canViewTask(req, task)) visible.push(task);
  }
  res.json({ tasks: visible });
});

router.get("/dashboard", async (req, res) => {
  if (!req.user.organization) return res.json({ stats: {}, activity: [], departmentDistribution: [] });
  const [rows] = await pool.execute(`
    SELECT t.*, cu.full_name creator_name, cu.email creator_email,
      mu.full_name assignee_member_name, mu.email assignee_member_email,
      ap.name assignee_position_name, ad.name assignee_department_name
    FROM tasks t
    LEFT JOIN users cu ON cu.id=t.creator_id
    LEFT JOIN users mu ON mu.id=t.assignee_member_id
    LEFT JOIN positions ap ON ap.id=t.assignee_position_id
    LEFT JOIN departments ad ON ad.id=t.assignee_department_id
    WHERE t.organization_id=? ORDER BY t.updated_at DESC`, [req.user.organization.id]);
  const visible = [];
  for (const row of rows) {
    const task = mapTask(row);
    if (await canViewTask(req, task)) visible.push(task);
  }
  const now = Date.now();
  const departmentCounts = new Map();
  for (const task of visible) {
    if (task.assigneeDepartment?.name) departmentCounts.set(task.assigneeDepartment.name, (departmentCounts.get(task.assigneeDepartment.name) || 0) + 1);
  }
  res.json({
    stats: {
      total: visible.length,
      completed: visible.filter(t => t.status === "Completed").length,
      active: visible.filter(t => ["Pending", "In Progress", "Submitted for Review", "Revision Required"].includes(t.status)).length,
      pendingReviews: visible.filter(t => t.status === "Submitted for Review").length,
      overdue: visible.filter(t => new Date(t.deadline).getTime() < now && t.status !== "Completed").length
    },
    departmentDistribution: Array.from(departmentCounts, ([name, count]) => ({ name, count })),
    activity: visible.slice(0, 8).map(t => ({ _id: t.id, title: t.title, status: t.status, updatedAt: t.updatedAt, priority: t.priority, deadline: t.deadline }))
  });
});

router.post("/", async (req, res) => {
  const parsed = z.object({
    title: z.string().trim().min(2), description: z.string().optional(), deadline: z.string(),
    priority: z.enum(["Low","Medium","High","Urgent"]).default("Medium"),
    assigneeType: z.enum(["position","department","member"]),
    assigneePosition: z.string().optional(), assigneeDepartment: z.string().optional(),
    assigneeMember: z.string().optional(), allowSubtasks: z.boolean().optional(), parent: z.string().optional()
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Valid task details are required" });
  if (!req.user.organization) return res.status(400).json({ message: "Join or create an organization first" });
  const data = parsed.data;
  if (data.parent) {
    const parent = await findTask(data.parent);
    if (!parent) return res.status(404).json({ message: "Parent task not found" });
    if (!parent.allowSubtasks) return res.status(403).json({ message: "Subtask creation is disabled for this task" });
    if (!(await canViewTask(req, parent))) return res.status(403).json({ message: "You cannot create subtasks for this task" });
  }
  const positionId = data.assigneeType === "position" ? data.assigneePosition || null : null;
  const departmentId = data.assigneeType === "department" ? data.assigneeDepartment || null : null;
  const memberId = data.assigneeType === "member" ? data.assigneeMember || null : null;
  if (positionId) {
    const [[position]] = await pool.execute("SELECT id FROM positions WHERE id=? AND organization_id=? LIMIT 1", [positionId, req.user.organization.id]);
    if (!position) return res.status(400).json({ message: "Invalid target position" });
  }
  if (departmentId) {
    const [[department]] = await pool.execute("SELECT id FROM departments WHERE id=? AND organization_id=? LIMIT 1", [departmentId, req.user.organization.id]);
    if (!department) return res.status(400).json({ message: "Invalid target department" });
  }
  const history = [{ toType:data.assigneeType, toPosition:positionId, toDepartment:departmentId, toMember:memberId, actor:req.user.id, createdAt:new Date().toISOString() }];
  const activity = [{ action:"Task created", details:data.title, actor:req.user.id, createdAt:new Date().toISOString() }];
  const [result] = await pool.execute(`INSERT INTO tasks
    (organization_id,title,description,deadline,priority,status,creator_id,parent_id,allow_subtasks,assignee_type,assignee_position_id,assignee_department_id,assignee_member_id,delegated_by_id,delegated_position_id,delegation_history,activity,reviews,attachments)
    VALUES (?,?,?,?,?, 'Pending', ?,?,?,?,?,?,?,?, ?,?,?,?,?)`, [
    req.user.organization.id, data.title, data.description || "", new Date(data.deadline), data.priority,
    req.user.id, data.parent || null, data.allowSubtasks || false, data.assigneeType, positionId, departmentId, memberId,
    req.user.id, req.user.position?.id || null, JSON.stringify(history), JSON.stringify(activity), "[]", "[]"
  ]);
  await notify(memberId || req.user.id, req, "Task assigned", `You received: ${data.title}`, "assignment", result.insertId);
  res.status(201).json({ task: await findTask(result.insertId) });
});

router.post("/:id/delegate", async (req, res) => {
  const parsed = z.object({
    assigneeType:z.enum(["position","department","member"]),
    assigneePosition:z.coerce.string().optional(),
    assigneeDepartment:z.coerce.string().optional(),
    assigneeMember:z.coerce.string().optional(),
    note:z.string().optional()
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message:"Valid delegation destination is required" });
  const task = await findTask(req.params.id);
  if (!task || task.organization !== req.user.organization.id) return res.status(404).json({ message:"Task not found" });
  if (!(await canViewTask(req, task)) && !(await isOrgAdmin(req))) return res.status(403).json({ message:"You cannot delegate this task" });
  const positionId = parsed.data.assigneeType === "position" ? parsed.data.assigneePosition || null : null;
  const departmentId = parsed.data.assigneeType === "department" ? parsed.data.assigneeDepartment || null : null;
  const memberId = parsed.data.assigneeType === "member" ? parsed.data.assigneeMember || null : null;
  if (positionId) {
    const [[position]] = await pool.execute("SELECT id FROM positions WHERE id=? AND organization_id=? LIMIT 1", [positionId, req.user.organization.id]);
    if (!position) return res.status(400).json({ message:"Invalid target position" });
  }
  if (departmentId) {
    const [[department]] = await pool.execute("SELECT id FROM departments WHERE id=? AND organization_id=? LIMIT 1", [departmentId, req.user.organization.id]);
    if (!department) return res.status(400).json({ message:"Invalid target department" });
  }
  if (memberId) {
    const [[member]] = await pool.execute("SELECT id FROM users WHERE id=? AND organization_id=? LIMIT 1", [memberId, req.user.organization.id]);
    if (!member) return res.status(400).json({ message:"Invalid target member" });
  }
  const history = [...task.delegationHistory, { from:req.user.id, toType:parsed.data.assigneeType, toPosition:positionId, toDepartment:departmentId, toMember:memberId, actor:req.user.id, note:parsed.data.note, createdAt:new Date().toISOString() }];
  const activity = [...task.activity, { action:"Task delegated", details:parsed.data.note || "Responsibility delegated", actor:req.user.id, createdAt:new Date().toISOString() }];
  await pool.execute(`UPDATE tasks SET assignee_type=?,assignee_position_id=?,assignee_department_id=?,assignee_member_id=?,delegated_by_id=?,delegated_position_id=?,status='Pending',delegation_history=?,activity=? WHERE id=?`, [
    parsed.data.assigneeType, positionId, departmentId, memberId, req.user.id, req.user.position?.id || null, JSON.stringify(history), JSON.stringify(activity), task.id
  ]);
  await notify(memberId || req.user.id, req, "Task delegated", `A new responsibility was delegated: ${task.title}`, "delegation", task.id);
  res.json({ task: await findTask(task.id) });
});

router.patch("/:id/status", async (req, res) => {
  const parsed = z.object({ status:z.enum(["Pending","In Progress","Submitted for Review","Revision Required","Approved","Completed"]) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message:"Invalid task status" });
  const task = await findTask(req.params.id);
  if (!task || task.organization !== req.user.organization.id) return res.status(404).json({ message:"Task not found" });
  if (!(await canViewTask(req, task)) && !(await isOrgAdmin(req))) return res.status(403).json({ message:"Permission denied" });
  const activity = [...task.activity, { action:`Status changed to ${parsed.data.status}`, actor:req.user.id, createdAt:new Date().toISOString() }];
  await pool.execute("UPDATE tasks SET status=?,activity=? WHERE id=?", [parsed.data.status, JSON.stringify(activity), task.id]);
  res.json({ task: await findTask(task.id) });
});

router.post("/:id/submit", async (req, res) => {
  const task = await findTask(req.params.id);
  if (!task || task.organization !== req.user.organization.id) return res.status(404).json({ message:"Task not found" });
  if (!(await canViewTask(req, task)) && !(await isOrgAdmin(req))) return res.status(403).json({ message:"Only the responsible assignee can submit" });
  if (!task.parent) {
    const [[row]] = await pool.execute("SELECT COUNT(*) AS count FROM tasks WHERE parent_id=? AND required_subtask=TRUE AND status<> 'Completed'", [task.id]);
    if (row.count) return res.status(409).json({ message:"Required subtasks must be completed and approved first" });
  }
  const activity = [...task.activity, { action:"Submitted for review", actor:req.user.id, createdAt:new Date().toISOString() }];
  await pool.execute("UPDATE tasks SET status='Submitted for Review',submitted_to_id=?,submitted_to_position_id=?,activity=? WHERE id=?", [
    task.delegatedBy?.id || null, task.delegatedPosition?.id || null, JSON.stringify(activity), task.id
  ]);
  if (task.delegatedBy?.id) await notify(task.delegatedBy.id, req, "Task submitted", `${task.title} is ready for review`, "review", task.id);
  res.json({ task: await findTask(task.id) });
});

router.post("/:id/review", async (req, res) => {
  const parsed = z.object({ decision:z.enum(["Approved","Revision Required"]), comment:z.string().max(2000).optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message:"Review decision is required" });
  const task = await findTask(req.params.id);
  if (!task || task.organization !== req.user.organization.id) return res.status(404).json({ message:"Task not found" });
  if (task.status !== "Submitted for Review") return res.status(409).json({ message:"Task is not awaiting review" });
  if (task.submittedTo?.id !== req.user.id && !(await isOrgAdmin(req))) return res.status(403).json({ message:"You are not the assigned reviewer" });
  const reviews = [...task.reviews, { reviewer:req.user.id, decision:parsed.data.decision, comment:parsed.data.comment || "", createdAt:new Date().toISOString() }];
  let status = "Revision Required";
  if (parsed.data.decision === "Approved") {
    if (task.parent) status = "Completed";
    else status = (await isOrgAdmin(req)) ? "Completed" : "Approved";
  }
  const activity = [...task.activity, { action:`Review: ${parsed.data.decision}`, details:parsed.data.comment, actor:req.user.id, createdAt:new Date().toISOString() }];
  await pool.execute("UPDATE tasks SET status=?,reviews=?,activity=? WHERE id=?", [status, JSON.stringify(reviews), JSON.stringify(activity), task.id]);
  await notify(task.assigneeMember?.id || task.creator?.id, req, parsed.data.decision === "Approved" ? "Task approved" : "Revision requested", `${task.title}: ${parsed.data.comment || parsed.data.decision}`, "review", task.id);
  res.json({ task: await findTask(task.id) });
});

router.get("/:id/subtasks", async (req, res) => {
  const parent = await findTask(req.params.id);
  if (!parent || parent.organization !== req.user.organization.id) return res.status(404).json({ message:"Task not found" });
  if (!(await canViewTask(req, parent)) && !(await isOrgAdmin(req))) return res.status(403).json({ message:"Permission denied" });
  const [rows] = await pool.execute(`SELECT t.*, cu.full_name creator_name, cu.email creator_email,
    mu.full_name assignee_member_name, mu.email assignee_member_email,
    mp.id assignee_member_position_id, mp.name assignee_member_position_name,
    ap.name assignee_position_name, ad.name assignee_department_name
    FROM tasks t LEFT JOIN users cu ON cu.id=t.creator_id LEFT JOIN users mu ON mu.id=t.assignee_member_id
    LEFT JOIN positions mp ON mp.id=mu.position_id
    LEFT JOIN positions ap ON ap.id=t.assignee_position_id LEFT JOIN departments ad ON ad.id=t.assignee_department_id
    WHERE t.parent_id=? ORDER BY t.created_at`, [parent.id]);
  res.json({ subtasks: rows.map(mapTask) });
});

router.get("/:id", async (req, res) => {
  const task = await findTask(req.params.id);
  if (!task || task.organization !== req.user.organization.id) return res.status(404).json({ message:"Task not found" });
  if (!(await canViewTask(req, task)) && !(await isOrgAdmin(req))) return res.status(403).json({ message:"Permission denied" });
  res.json({ task });
});

export default router;
