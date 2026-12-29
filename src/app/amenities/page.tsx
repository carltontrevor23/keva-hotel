import { redirect } from "next/navigation";

export const metadata = {
  title: "Services | Keva Hotel",
  robots: { index: false, follow: false },
};

export default function AmenitiesPage(): never {
  redirect("/#services");
}
