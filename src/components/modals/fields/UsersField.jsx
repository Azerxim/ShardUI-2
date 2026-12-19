import { useEffect, useState } from "react";
import { getUsers } from "@/services/api";
import FieldWrapper from "@/components/modals/fields/FieldWrapper";
import Choix from "@/components/ui/Choix";

// Liste déroulante des utilisateurs
export default function UsersField({ champ, value, onChange }) {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    getUsers()
      .then(setUsers)
      .catch((error) => console.error("Error fetching users:", error));
  }, []);

  return (
    <FieldWrapper champ={champ}>
      <Choix
        champ={champ.name}
        label={champ.label}
        options={users.map((user) => ({ value: user.id, label: user.full_name ? user.full_name : user.username, icone: "fa-solid fa-user" }))}
        value={value}
        required={champ.required}
        vide="Personne"
        forme="liste"
        onChange={(v) => onChange(champ.name, v)}
      />
    </FieldWrapper>
  );
}
