import { Router } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool } from "../config/db.js";
import { requireAuth, getUserById } from "../middleware/auth.js";
const router = Router();
function setSession(res, userId) {
    const token = jwt.sign({ id: userId }, process.env.JWT_SECRET || "development-only-secret", { expiresIn: "7d" });
    res.cookie("clubflow_token", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 7 * 24 * 60 * 60 * 1000
    });
}
router.post("/register", async (req, res) => {
    const parsed = z.object({
        fullName: z.string().trim().min(2),
        email: z.string().email(),
        password: z.string().min(8)
    }).safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ message: "Valid name, email and 8-character password are required", issues: parsed.error.flatten() });
    const [existing] = await pool.execute("SELECT id FROM users WHERE email=? LIMIT 1", [parsed.data.email.toLowerCase()]);
    if (existing.length)
        return res.status(409).json({ message: "Email is already registered" });
    const hashed = await bcrypt.hash(parsed.data.password, 12);
    const [result] = await pool.execute("INSERT INTO users (full_name,email,password) VALUES (?,?,?)", [parsed.data.fullName, parsed.data.email.toLowerCase(), hashed]);
    setSession(res, String(result.insertId));
    res.status(201).json({ user: { id: result.insertId, fullName: parsed.data.fullName, email: parsed.data.email.toLowerCase() } });
});
router.post("/login", async (req, res) => {
    const parsed = z.object({ email: z.string().email(), password: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ message: "Email and password are required" });
    const [users] = await pool.execute("SELECT id,password FROM users WHERE email=? LIMIT 1", [parsed.data.email.toLowerCase()]);
    const user = users[0];
    if (!user || !(await bcrypt.compare(parsed.data.password, user.password)))
        return res.status(401).json({ message: "Invalid email or password" });
    const fullUser = await getUserById(user.id);
    setSession(res, String(user.id));
    res.json({ user: { id: fullUser.id, fullName: fullUser.fullName, email: fullUser.email, organization: fullUser.organization, position: fullUser.position, department: fullUser.department } });
});
router.post("/logout", (_req, res) => {
    res.clearCookie("clubflow_token");
    res.json({ message: "Logged out" });
});
router.get("/me", requireAuth, async (req, res) => {
    res.json({ user: req.user });
});
router.patch("/profile", requireAuth, async (req, res) => {
    const parsed = z.object({
        fullName: z.string().trim().min(2).optional(),
        profilePicture: z.string().max(500).optional()
    }).safeParse(req.body);
    if (!parsed.success)
        return res.status(400).json({ message: "Invalid profile data" });
    await pool.execute("UPDATE users SET full_name=COALESCE(?,full_name), profile_picture=? WHERE id=?", [
        parsed.data.fullName || null,
        parsed.data.profilePicture !== undefined ? parsed.data.profilePicture : req.user.profilePicture || null,
        req.user.id
    ]);
    res.json({ user: await getUserById(req.user.id) });
});
export default router;
