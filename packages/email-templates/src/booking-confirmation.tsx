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

interface BookingConfirmationProps {
  guestName: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  confirmationCode: string;
  total: number;
  currency: string;
  tenantName: string;
}

export function BookingConfirmationEmail({
  guestName,
  propertyName,
  checkIn,
  checkOut,
  confirmationCode,
  total,
  currency,
  tenantName,
}: BookingConfirmationProps) {
  return (
    <Html>
      <Head />
      <Preview>Booking confirmed — {confirmationCode}</Preview>
      <Body>
        <Container>
          <Heading>Booking Confirmed</Heading>
          <Text>Hi {guestName},</Text>
          <Text>Your booking at {propertyName} is confirmed.</Text>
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
            <Text>
              <strong>Total:</strong> {currency} {total.toFixed(2)}
            </Text>
          </Section>
          <Hr />
          <Text>Thank you for booking with {tenantName}.</Text>
        </Container>
      </Body>
    </Html>
  );
}
