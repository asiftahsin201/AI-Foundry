// Shows ?error= or ?ok= messages passed back from server actions.
export default function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error)
    return (
      <p role="alert" className="mb-5 rounded-xl border border-[#f1b5b1] bg-tone-red-bg p-4 font-semibold text-tone-red-fg">
        {error}
      </p>
    );
  if (ok)
    return (
      <p role="status" className="mb-5 rounded-xl border border-[#a9dcc3] bg-tone-green-bg p-4 font-semibold text-tone-green-fg">
        {ok}
      </p>
    );
  return null;
}
