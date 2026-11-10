export interface Workshop {
  id: number;
  title: string;
  description: string;
  shortDescription?: string | null;
  imageUrl?: string | null;
  detailsImageUrl?: string | null;
  startsAt: string | null;
  registrationDeadline?: string | null;
  maxParticipants?: number | null;
  registrationCount?: number;
  isFull?: boolean;
  location: string;
  priceHuf: number | null;
  registrationOpen: boolean;
}
