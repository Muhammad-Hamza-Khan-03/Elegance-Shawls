// An example of the WhatsApp conversation an order starts. It is a picture of the flow, so it is labelled as an example
// and its words are illustrative: the real message is built from the shopper's own cart.
export function ChatPreview({ className = '' }: { className?: string }) {
  return (
    <figure className={`relative mx-auto w-full max-w-[340px] ${className}`}>
      <div className="overflow-hidden rounded-[2.2rem] border-[10px] border-[#14193a] bg-[#efe7dc] shadow-[0_40px_80px_-30px_rgba(31,42,85,0.6)]">
        <div className="flex items-center gap-3 bg-[#1f2a55] px-4 pb-3 pt-5 text-white">
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-white/15 font-heading text-lg">E</span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">Elegance Shawls</span>
            <span className="block text-xs text-white/70">Replies on WhatsApp</span>
          </span>
        </div>
        <div className="space-y-3 bg-[radial-gradient(circle_at_1px_1px,rgba(31,42,85,0.08)_1px,transparent_0)] bg-[size:14px_14px] px-3.5 py-5 text-[13px] leading-5">
          <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#d9f2cf] px-3 py-2 text-[#1d2a1a] shadow-sm">
            Hi! I&rsquo;d like to order:
            <span className="mt-1.5 block font-semibold">1 × Wool shawl, Maroon, free size</span>
            <span className="mt-1.5 block text-[#4a5a45]">Order reference ES-4821</span>
          </p>
          <p className="w-fit max-w-[85%] rounded-xl rounded-tl-sm bg-white px-3 py-2 text-[#1f2a55] shadow-sm">
            Thank you! It&rsquo;s in stock. Please share your city and we&rsquo;ll confirm delivery and payment.
          </p>
          <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-tr-sm bg-[#d9f2cf] px-3 py-2 text-[#1d2a1a] shadow-sm">Lahore, please.</p>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-xs text-muted-ink">Example conversation</figcaption>
    </figure>
  );
}
