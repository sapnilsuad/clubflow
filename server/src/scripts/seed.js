import "dotenv/config";
import bcrypt from "bcryptjs";
import { connectDatabase, pool } from "../config/db.js";

async function seed() {
  await connectDatabase();
  await pool.query("SET FOREIGN_KEY_CHECKS=0");
  for (const table of ["notifications","tasks","users","departments","positions","organizations"]) {
    await pool.query(`DELETE FROM ${table}`);
    await pool.query(`ALTER TABLE ${table} AUTO_INCREMENT=1`);
  }
  await pool.query("SET FOREIGN_KEY_CHECKS=1");

  const password = await bcrypt.hash("ClubFlow123!", 12);
  async function createUser(fullName, email) {
    const [result] = await pool.execute("INSERT INTO users (full_name,email,password) VALUES (?,?,?)", [fullName,email,password]);
    return result.insertId;
  }
  const president = await createUser("Aisha Rahman","president@clubflow.demo");
  const secretary = await createUser("Rafi Hasan","secretary@clubflow.demo");
  const programmingHead = await createUser("Nafis Karim","programming@clubflow.demo");
  const designHead = await createUser("Tanjina Haque","design@clubflow.demo");
  const memberA = await createUser("Sami Islam","membera@clubflow.demo");
  const memberB = await createUser("Maya Chowdhury","memberb@clubflow.demo");

  const [orgResult] = await pool.execute("INSERT INTO organizations (name,description,creator_id) VALUES (?,?,?)", ["Northstar University Club","Student technology and innovation community",president]);
  const orgId = orgResult.insertId;
  const [presidentPosition] = await pool.execute("INSERT INTO positions (name,organization_id,is_admin) VALUES ('President',?,TRUE)", [orgId]);
  const [secretaryPosition] = await pool.execute("INSERT INTO positions (name,organization_id,parent_id) VALUES ('General Secretary',?,?)", [orgId,presidentPosition.insertId]);
  const [programmingPosition] = await pool.execute("INSERT INTO positions (name,organization_id,parent_id) VALUES ('Programming Head',?,?)", [orgId,secretaryPosition.insertId]);
  const [designPosition] = await pool.execute("INSERT INTO positions (name,organization_id,parent_id) VALUES ('Design Head',?,?)", [orgId,secretaryPosition.insertId]);
  const [programmingMemberPosition] = await pool.execute("INSERT INTO positions (name,organization_id,parent_id) VALUES ('Programming Member',?,?)", [orgId,programmingPosition.insertId]);
  const [programmingDepartment] = await pool.execute("INSERT INTO departments (name,organization_id,head_position_id) VALUES ('Programming',?,?)", [orgId,programmingPosition.insertId]);
  const [designDepartment] = await pool.execute("INSERT INTO departments (name,organization_id,head_position_id) VALUES ('Design',?,?)", [orgId,designPosition.insertId]);

  await pool.execute("UPDATE organizations SET president_position_id=? WHERE id=?", [presidentPosition.insertId,orgId]);
  await pool.execute("UPDATE users SET organization_id=?,position_id=? WHERE id=?", [orgId,presidentPosition.insertId,president]);
  await pool.execute("UPDATE users SET organization_id=?,position_id=? WHERE id=?", [orgId,secretaryPosition.insertId,secretary]);
  await pool.execute("UPDATE users SET organization_id=?,position_id=?,department_id=? WHERE id=?", [orgId,programmingPosition.insertId,programmingDepartment.insertId,programmingHead]);
  await pool.execute("UPDATE users SET organization_id=?,position_id=?,department_id=? WHERE id=?", [orgId,designPosition.insertId,designDepartment.insertId,designHead]);
  await pool.execute("UPDATE users SET organization_id=?,position_id=?,department_id=? WHERE id=?", [orgId,programmingMemberPosition.insertId,programmingDepartment.insertId,memberA]);
  await pool.execute("UPDATE users SET organization_id=?,position_id=?,department_id=? WHERE id=?", [orgId,designPosition.insertId,designDepartment.insertId,memberB]);

  const now = new Date();
  const deadline1 = new Date(now.getTime()+14*86400000);
  const history = [{toType:"position",toPosition:secretaryPosition.insertId,actor:president,createdAt:now.toISOString()}];
  const activity = [{action:"Task created",actor:president,createdAt:now.toISOString()},{action:"Delegated to General Secretary",actor:president,createdAt:now.toISOString()}];
  const [parentResult] = await pool.execute(`INSERT INTO tasks
    (organization_id,title,description,deadline,priority,status,creator_id,allow_subtasks,assignee_type,assignee_position_id,delegated_by_id,delegated_position_id,delegation_history,activity,reviews,attachments)
    VALUES (?,?,?,?, 'Urgent','In Progress',?,TRUE,'position',?,?,?, ?,?,'[]','[]')`, [
    orgId,"Plan the Annual Tech Seminar","Coordinate the full seminar plan, materials, registration, and on-site arrangements.",deadline1,
    president,secretaryPosition.insertId,president,presidentPosition.insertId,JSON.stringify(history),JSON.stringify(activity)
  ]);
  await pool.execute(`INSERT INTO tasks
    (organization_id,title,description,deadline,priority,status,creator_id,parent_id,allow_subtasks,assignee_type,assignee_member_id,delegated_by_id,delegated_position_id,activity,reviews,attachments)
    VALUES (?,?,?,?, 'High','In Progress',?,?,FALSE,'member',?,?,?,?,'[]','[]')`, [
    orgId,"Prepare seminar registration form","Collect attendee details and capacity limits.",new Date(now.getTime()+5*86400000),
    secretary,parentResult.insertId,memberA,secretary,presidentPosition.insertId,JSON.stringify([{action:"Subtask created",actor:secretary,createdAt:now.toISOString()}])
  ]);
  await pool.execute(`INSERT INTO tasks
    (organization_id,title,description,deadline,priority,status,creator_id,parent_id,allow_subtasks,assignee_type,assignee_member_id,delegated_by_id,delegated_position_id,activity,reviews,attachments)
    VALUES (?,?,?,?, 'Medium','Pending',?,?,FALSE,'member',?,?,?,?,'[]','[]')`, [
    orgId,"Create event visual materials","Design banner, poster, and presentation templates.",new Date(now.getTime()+7*86400000),
    secretary,parentResult.insertId,memberB,secretary,presidentPosition.insertId,JSON.stringify([{action:"Subtask created",actor:secretary,createdAt:now.toISOString()}])
  ]);
  await pool.execute("INSERT INTO notifications (user_id,organization_id,type,title,message,task_id) VALUES (?,?,?,?,?,?)", [secretary,orgId,"assignment","Task assigned","Plan the Annual Tech Seminar",parentResult.insertId]);
  await pool.execute("INSERT INTO notifications (user_id,organization_id,type,title,message) VALUES (?,?,?,?,?)", [memberA,orgId,"assignment","Subtask assigned","Prepare seminar registration form"]);
  await pool.execute("INSERT INTO notifications (user_id,organization_id,type,title,message) VALUES (?,?,?,?,?)", [memberB,orgId,"assignment","Subtask assigned","Create event visual materials"]);

  console.log("ClubFlow demo data seeded into MySQL");
  console.log("Accounts: president@clubflow.demo, secretary@clubflow.demo, programming@clubflow.demo, design@clubflow.demo, membera@clubflow.demo, memberb@clubflow.demo");
  console.log("Password: ClubFlow123!");
  await pool.end();
}

seed().catch(error => { console.error(error); process.exit(1); });
