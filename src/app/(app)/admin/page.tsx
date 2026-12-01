import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient, getSessionProfile } from "@/lib/supabase/server";
import { humanDate } from "@/lib/time";
import { setRole, setSuspended } from "./actions";

export const metadata: Metadata = { title: "Registrar console" };

type AdminUser = {
  id: string;
  full_name: string;
  role: "student" | "professor" | "admin";
  email: string;
  student_no: string | null;
  employee_no: string | null;
  department: string | null;
  is_suspended: boolean;
  created_at: string;
};

type AdminClass = {
  id: string;
  code: string;
  name: string;
  section: string | null;
  term: string | null;
  created_at: string;
  professor: { full_name: string } | null;
};

export default async function AdminPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  if (session.profile.role !== "admin") redirect("/dashboard");

  const supabase = await createClient();

  const [{ data: userRows }, { data: classRows }, { data: memberRows }, { count: entryCount }] =
    await Promise.all([
      supabase.rpc("admin_list_users"),
      supabase
        .from("classes")
        .select("id, code, name, section, term, created_at, professor:profiles(full_name)")
        .order("created_at", { ascending: false }),
      supabase.from("class_members").select("class_id").eq("status", "approved"),
      supabase.from("schedule_entries").select("id", { count: "exact", head: true }),
    ]);

  const users = (userRows ?? []) as AdminUser[];
  const classes = ((classRows ?? []) as unknown as AdminClass[]);
  const members = (memberRows ?? []) as { class_id: string }[];

  const countByClass = new Map<string, number>();
  for (const row of members) {
    countByClass.set(row.class_id, (countByClass.get(row.class_id) ?? 0) + 1);
  }

  const byRole = {
    student: users.filter((u) => u.role === "student").length,
    professor: users.filter((u) => u.role === "professor").length,
    admin: users.filter((u) => u.role === "admin").length,
  };

  return (
    <div className="mx-auto max-w-[1300px]">
      <header className="border-b border-ink/70 pb-5">
        <p className="label">Registrar console</p>
        <h1 className="mt-3 text-[clamp(2rem,4.4vw,3rem)] leading-[0.98]">
          Supervision
        </h1>
        <p className="mt-2 text-[13.5px] text-ink-soft">
          Accounts, roles and every active section on F.A.S.S.
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 divide-x divide-line border-y border-line md:grid-cols-5">
        <Stat label="Accounts" value={String(users.length)} foot="total" />
        <Stat label="Students" value={String(byRole.student)} foot="accounts" />
        <Stat label="Faculty" value={String(byRole.professor)} foot="accounts" />
        <Stat label="Sections" value={String(classes.length)} foot="created" />
        <Stat label="Entries" value={String(entryCount ?? 0)} foot="schedule rows" />
      </div>

      <section className="mt-10">
        <div className="flex items-baseline justify-between border-b border-line pb-2">
          <h2 className="text-[1.5rem] leading-none">Accounts</h2>
          <span className="label">{users.length} rows</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line">
                {["Name", "Email", "Role", "Status", "Joined", ""].map((h) => (
                  <th key={h} className="py-2 pr-3">
                    <span className="label" style={{ fontSize: 9 }}>
                      {h}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const self = user.id === session.userId;
                return (
                  <tr key={user.id} className="border-b border-line align-top">
                    <td className="py-3 pr-3">
                      <p className="text-[13px]">{user.full_name}</p>
                      <p className="font-mono text-[10px] text-ink-soft">
                        {user.student_no || user.employee_no || "—"}
                      </p>
                    </td>
                    <td className="py-3 pr-3 font-mono text-[11px] text-ink-soft">
                      {user.email}
                    </td>
                    <td className="py-3 pr-3">
                      <form action={setRole} className="flex items-center gap-1.5">
                        <input type="hidden" name="user_id" value={user.id} />
                        <select
                          name="role"
                          defaultValue={user.role}
                          disabled={self}
                          className="border border-line-2 bg-paper-2 px-1.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em]"
                        >
                          <option value="student">student</option>
                          <option value="professor">professor</option>
                          <option value="admin">admin</option>
                        </select>
                        {!self && (
                          <button className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft hover:text-navy">
                            set
                          </button>
                        )}
                      </form>
                    </td>
                    <td className="py-3 pr-3">
                      {user.is_suspended ? (
                        <span className="chip border-red/40 text-red">suspended</span>
                      ) : (
                        <span className="chip">active</span>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-mono text-[10px] text-ink-soft">
                      {humanDate(user.created_at)}
                    </td>
                    <td className="py-3">
                      {!self && (
                        <form action={setSuspended}>
                          <input type="hidden" name="user_id" value={user.id} />
                          <input
                            type="hidden"
                            name="suspended"
                            value={String(!user.is_suspended)}
                          />
                          <button className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft hover:text-red">
                            {user.is_suspended ? "reinstate" : "suspend"}
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-12">
        <div className="flex items-baseline justify-between border-b border-line pb-2">
          <h2 className="text-[1.5rem] leading-none">Sections</h2>
          <span className="label">{classes.length} total</span>
        </div>
        {classes.length === 0 ? (
          <p className="py-6 text-[13px] text-ink-soft">No sections yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {classes.map((cls) => (
              <li key={cls.id} className="flex flex-wrap items-center gap-4 py-3.5">
                <span className="font-mono text-[10px] tracking-[0.16em] text-ink-soft">
                  {cls.code}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/c/${cls.code}`} className="text-[14px] hover:underline">
                    {cls.name}
                  </Link>
                  <p className="text-[11.5px] text-ink-soft">
                    {[cls.section, cls.term].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                <p className="text-[12px] text-ink-soft">
                  {cls.professor?.full_name ?? "Unknown"}
                </p>
                <p className="font-mono text-[10px] text-ink-soft">
                  {countByClass.get(cls.id) ?? 0} students
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value, foot }: { label: string; value: string; foot: string }) {
  return (
    <div className="px-3 py-3.5 first:pl-0">
      <p className="label">{label}</p>
      <p className="mt-1.5 font-display text-[1.75rem] leading-none">{value}</p>
      <p className="mt-1 truncate text-[10.5px] text-ink-soft">{foot}</p>
    </div>
  );
}
