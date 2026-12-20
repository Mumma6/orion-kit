import { brand } from "@workspace/config/brand";
import { AccountMessage, subjects, type LinkProps } from "../layout";
export default function VerifyAddress({ link }: LinkProps) {
  return (
    <AccountMessage
      subject={subjects.verify}
      link={link}
      intro={`Welcome to ${brand.name}. Confirm your address to open your private workspace.`}
    />
  );
}

VerifyAddress.PreviewProps = { link: "http://127.0.0.1:3001/verify" } satisfies LinkProps;
