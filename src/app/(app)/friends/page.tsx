import { EmptyState } from "@/components/shared/empty-state";

export default function FriendsPage() {
  return (
    <div className="mx-auto w-full max-w-xl p-6 lg:p-8">
      <h1 className="mb-4 text-2xl font-semibold">Friends</h1>
      <EmptyState
        icon="users"
        title="Friends arrive with accounts"
        body="Add friends by username, see their progress read-only, and overlay their lines on yours. This needs the Supabase backend, which is the next milestone."
      />
    </div>
  );
}
