import { brand } from "@workspace/config/brand";
import { AccountMessage, subjects, type LinkProps } from "../layout";
export default function ResetPassword({ link }: LinkProps) {
  return (
    <AccountMessage
      subject={subjects.reset}
      link={link}
      intro={`We received a request to change your ${brand.name} password. Use the link below to choose a new one.`}
    />
  );
}

ResetPassword.PreviewProps = { link: "http://127.0.0.1:3001/reset" } satisfies LinkProps;
