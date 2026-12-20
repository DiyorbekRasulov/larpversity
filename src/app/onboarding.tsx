import { ProfileForm } from '@/components/profile-form';

export default function Onboarding() {
  return (
    <ProfileForm
      title="Welcome to Larpversity"
      subtitle="Two quick questions so your lessons start at the right level."
      submitLabel="Start learning"
      markOnboarded
    />
  );
}
