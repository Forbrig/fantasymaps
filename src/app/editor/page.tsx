import { Suspense } from "react";
import { EditorPage } from "@/components/editor/EditorPage";

export default function Page() {
  // The map to open is in the address, which is only known in the browser
  return (
    <Suspense>
      <EditorPage />
    </Suspense>
  );
}
