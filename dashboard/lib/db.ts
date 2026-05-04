import Database from "better-sqlite3";
import path from "path";

export function openPapcornsDb() {
  return new Database(path.join(process.cwd(), "..", "papcorns.sqlite"), {
    readonly: true,
  });
}
