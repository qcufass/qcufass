export type Role = "student" | "professor" | "admin";

export type Profile = {
  id: string;
  role: Role;
  full_name: string;
  student_no: string | null;
  employee_no: string | null;
  department: string | null;
  is_suspended: boolean;
  created_at: string;
};

export type ProfileLite = Pick<Profile, "id" | "full_name" | "role">;

export type ClassRow = {
  id: string;
  code: string;
  name: string;
  course_code: string | null;
  section: string | null;
  term: string | null;
  description: string | null;
  professor_id: string;
  is_archived: boolean;
  created_at: string;
};

export type ClassWithProf = ClassRow & {
  professor: ProfileLite | null;
};

export type Entry = {
  id: string;
  class_id: string;
  title: string;
  day_of_week: number | null;
  starts_at: string | null;
  ends_at: string | null;
  room: string | null;
  delivery: "onsite" | "online" | "hybrid";
  notes: string | null;
  event_date: string | null;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type EntryWithClass = Entry & {
  classes: Pick<ClassRow, "code" | "name" | "course_code" | "section"> | null;
};

export type Announcement = {
  id: string;
  class_id: string;
  author_id: string;
  title: string;
  body: string;
  is_published: boolean;
  created_at: string;
};

export type CommentRow = {
  id: string;
  class_id: string;
  schedule_entry_id: string | null;
  announcement_id: string | null;
  author_id: string;
  body: string;
  created_at: string;
  author: { id: string; full_name: string; role: string } | null;
};

export type NotificationRow = {
  id: string;
  user_id: string;
  class_id: string | null;
  title: string;
  body: string | null;
  url: string | null;
  is_read: boolean;
  created_at: string;
};

export type MemberRow = {
  id: string;
  class_id: string;
  student_id: string;
  status: "approved" | "removed";
  joined_at: string;
  student: ProfileLite | null;
};
