import Image from "next/image";
import { Card } from "@/components/ui/Card";

const rideFeatures = [
  {
    label: "Scheduling",
    title: "Plan the day around people, not paperwork",
    description:
      "Book one-time or recurring rides, capture pickup and drop-off details, and build daily schedules around volunteer availability and passenger needs.",
    image: "/images/what-we-do/scheduling.jpg",
    alt: "A county scheduler planning the day at a desk",
  },
  {
    label: "Rides",
    title: "Keep every ride moving from request to drop-off",
    description:
      "Track each request through assignment, pickup, transport, and completion, with clear status updates for passengers, drivers, and support teams.",
    image: "/images/what-we-do/rides.jpg",
    alt: "A volunteer driver helping an older passenger with a walker beside a car",
  },
  {
    label: "Mapping",
    title: "Give drivers routes that make sense",
    description:
      "Map addresses, calculate mileage, and show volunteer drivers the route context they need—so time and county resources go further.",
    image: "/images/what-we-do/mapping.png",
    alt: "A route map showing a pickup and drop-off connected by a highlighted drive",
  },
  {
    label: "Teamwork",
    title: "Bring the whole team into one shared system",
    description:
      "Connect schedulers, dispatchers, drivers, and support staff with role-based access, notifications, review queues, and a complete ride history.",
    image: "/images/what-we-do/team-collaboration.jpg",
    alt: "A county transportation team planning together around a laptop",
  },
];

const capabilities = [
  {
    title: "Ride intake",
    description: "Take requests from staff and support teams, with dispatch review built in.",
  },
  {
    title: "Driver and fleet management",
    description: "Keep profiles and vehicles, availability, assignments, and ride history together.",
  },
  {
    title: "Live status updates",
    description: "Keep passengers, drivers, and staff informed from assignment to completion.",
  },
  {
    title: "Reporting & oversight",
    description: "Give counties and funders the visibility they need to measure impact.",
  },
];

export function Features() {
  return (
    <section id="features" className="bg-paper py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-3xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700">
            What We Do
          </span>
          <h2 className="text-6xl font-bold tracking-tight text-ink-900 sm:text-7xl">
            Built to ease the burden of transportation coordination
          </h2>
          <p className="mt-4 text-lg text-ink-500">
            CivicRide is a transportation scheduling, dispatch, and drive system for counties
            with volunteer driving programs—connecting ride intake, assignment, mapping, and
            driver coordination in one place.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-6">
          <article className="group relative overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition-shadow duration-300 hover:shadow-xl md:col-span-2 lg:col-span-6 lg:grid lg:grid-cols-[1.1fr_0.9fr]">
            <div className="relative h-64 sm:h-80 lg:h-auto lg:min-h-[22rem]">
              <Image
                src="/images/what-we-do/dispatch.jpg"
                alt="A county dispatch team coordinating rides at computers with headsets"
                fill
                sizes="(min-width: 1024px) 55vw, 100vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-900/60 via-brand-900/10 to-transparent" />
              <span className="absolute left-5 top-5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-700 shadow-sm">
                Dispatch
              </span>
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-600">
                Run the day
              </p>
              <h3 className="mt-2 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
                Dispatch every ride with confidence
              </h3>
              <p className="mt-3 leading-relaxed text-ink-500">
                See every ride request, volunteer driver, and status on one live board. Assign
                the right driver, adjust when plans change, and keep the day moving without
                spreadsheets or phone tag.
              </p>
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Dispatch capabilities">
                {["Live ride board", "Volunteer driver assignment", "Route and mileage visibility"].map((item) => (
                  <li
                    key={item}
                    className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold text-ink-500"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </article>

          {rideFeatures.map((feature) => (
            <article
              key={feature.title}
              className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg md:col-span-1 lg:col-span-3"
            >
              <div className="relative h-48 overflow-hidden sm:h-52">
                <Image
                  src={feature.image}
                  alt={feature.alt}
                  fill
                  sizes="(min-width: 1024px) 50vw, (min-width: 768px) 50vw, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-900/35 via-transparent to-transparent" />
                <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-700 shadow-sm">
                  {feature.label}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="text-xl font-bold text-ink-900">{feature.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-500">{feature.description}</p>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-16">
          <h3 className="mb-8 text-center text-sm font-semibold uppercase tracking-wide text-ink-500">
            Built around the whole ride
          </h3>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {capabilities.map((item) => (
              <Card key={item.title} className="p-6">
                <span
                  className="mb-4 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700"
                  aria-hidden="true"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12l4 4L19 6" />
                  </svg>
                </span>
                <h4 className="mb-2 font-semibold text-ink-900">{item.title}</h4>
                <p className="text-sm text-ink-500">{item.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
