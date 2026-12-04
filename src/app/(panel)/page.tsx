import { redirect } from "next/navigation";

/** This version has no dashboard: the clients are the front door. */
export default function Home() {
  redirect("/clientes");
}
