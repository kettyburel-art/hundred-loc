import { Entete } from "@/components/Entete";
export default function Pages({ children }: { children: React.ReactNode }) { return <><Entete /><main id="contenu" className="large">{children}</main></>; }
