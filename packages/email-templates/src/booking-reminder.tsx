import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Text,
  Heading,
  Hr,
} from '@react-email/components';

interface BookingReminderProps {
  guestName: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  confirmationCode: string;
  tenantName: string;
}

export function BookingReminderEmail({
  guestName,
  propertyName,
  checkIn,
  checkOut,
  confirmationCode,
  tenantName,
}: BookingReminderProps) {
  return (
    <Html>
      <Head />
      <Preview>Upcoming stay at {propertyName}</Preview>
      <Body>
        <Container>
          <Heading>Reminder: Upcoming Stay</Heading>
          <Text>Hi {guestName},</Text>
          <Text>Just a reminder about your upcoming stay at {propertyName}.</Text>
          <Section>
            <Text>
              <strong>Confirmation code:</strong> {confirmationCode}
            </Text>
            <Text>
              <strong>Check-in:</strong> {checkIn}
            </Text>
            <Text>
              <strong>Check-out:</strong> {checkOut}
            </Text>
          </Section>
          <Hr />
          <Text>Thank you for booking with {tenantName}.</Text>
        </Container>
      </Body>
    </Html>
  );
}
