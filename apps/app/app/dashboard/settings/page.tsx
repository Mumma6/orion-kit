import { SessionBoundary } from "../../../features/session/workspace";
import { requireSession } from "../../../features/session/server";
import { DeleteAccount } from "../../../features/settings/delete-account";
import { ProfileForm } from "../../../features/settings/profile-form";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const { viewer } = await requireSession();
  return (
    <SessionBoundary actor={viewer.id}>
      <div className="grid gap-6">
        <h1 className="title">Settings</h1>
        <ProfileForm timezones={["UTC", ...Intl.supportedValuesOf("timeZone")]} />
        <DeleteAccount />
      </div>
    </SessionBoundary>
  );
}
