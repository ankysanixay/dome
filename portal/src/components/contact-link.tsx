export function ContactLink({
  type,
  value,
}: {
  type: "tel" | "mailto"
  value: string
}) {
  return (
    <a
      href={`${type}:${value}`}
      className="underline-offset-4 hover:underline pointer-coarse:inline-block pointer-coarse:py-3 pointer-coarse:underline"
    >
      {value}
    </a>
  )
}
