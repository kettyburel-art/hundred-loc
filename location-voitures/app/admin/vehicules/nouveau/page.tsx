import { FicheVehicule } from "@/components/FicheVehicule";
import { exigerPersonnel } from "@/lib/auth";
export default async function Page() { await exigerPersonnel(); return <><h1>Ajouter un véhicule</h1><div className="bloc"><FicheVehicule /></div></>; }
