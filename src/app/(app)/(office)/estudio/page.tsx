import { redirect } from "next/navigation";

// O Estúdio de Vídeo agora fica no card do Edu (Editor de Vídeo), no Time de Marketing
export default function Page() { redirect("/time/marketing?e=video"); }
