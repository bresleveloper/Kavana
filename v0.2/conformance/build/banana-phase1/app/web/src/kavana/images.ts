// An image value is the path or the address of a picture, or a description of one in words.
// isPicture says which of the two a text is. It is the rule by which the tool itself tells them apart
// when it checks the source, so the code and the tool never disagree about a value.
export function isPicture(value: string): boolean {
  return /^(https?:|\/|\.\/|\.\.\/)/.test(value) || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(value) || /^[\w-]+\/[\w./-]+$/.test(value)
}
