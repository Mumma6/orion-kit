import { brand } from "@workspace/config/brand";
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from "react-email";

export interface LinkProps {
  link: string;
}
export const subjects = {
  verify: "Verify your email",
  reset: "Reset your password",
} as const;
type Message = LinkProps & { subject: string; intro: string };

export function AccountMessage({ subject, link, intro }: Message) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{subject}</Preview>
      <Body
        style={{
          fontFamily: "Arial, sans-serif",
          color: "#19182b",
          backgroundColor: "#f6f7fb",
          padding: "32px 12px",
        }}
      >
        <Container
          style={{
            maxWidth: "460px",
            margin: "0 auto",
            padding: "28px",
            borderRadius: "16px",
            backgroundColor: "white",
          }}
        >
          <Text style={{ color: "#5737d4", fontWeight: 700 }}>{brand.name}</Text>
          <Heading>{subject}</Heading>
          <Text>{intro}</Text>
          <Text>
            This link is valid for one hour. Ignore this email if you did not make this request.
          </Text>
          <Button
            href={link}
            style={{
              padding: "14px 20px",
              color: "white",
              backgroundColor: "#5336b5",
              borderRadius: "10px",
            }}
          >
            {subject}
          </Button>
        </Container>
      </Body>
    </Html>
  );
}
