import Link from "next/link";
import { Compass, ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <section className="flex-1 flex items-center justify-center px-4 py-24">
      <div className="max-w-md text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <p className="text-sm font-semibold text-indigo-600">404</p>
        <h1 className="text-3xl font-black tracking-tight text-gray-900">We couldn&apos;t find that page</h1>
        <p className="text-gray-600">
          The link may be broken or the product may no longer be available.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            href="/products"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition-colors"
          >
            Browse products <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-6 py-3 rounded-xl border border-gray-200 bg-white font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Go home
          </Link>
        </div>
      </div>
    </section>
  );
}
