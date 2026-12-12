import { sql, one, tx, close, check } from "./db";
const [, , email, phone, role] = process.argv;
check(
  ["owner", "staff", "remove"].includes(role),
  "Usage: npm run admin -- email +91number owner|staff|remove",
);
await tx(async () => {
  const u = await one(
    "select users.id from users join profiles on users.id=profiles.uid where email=$1 and phone=$2",
    email.toLowerCase(),
    phone,
  );
  check(u, "No matching verified identity.");
  await sql("delete from roles where uid=$1", [u.id]);
  if (role !== "remove")
    await sql("insert into roles values($1,$2)", [u.id, role]);
  await sql("delete from sessions where uid=$1", [u.id]);
  await sql("insert into audit(action,target) values($1,$2)", [
    "CLI role " + role,
    u.id,
  ]);
});
await close();
console.log("Role updated. Sign in again.");
