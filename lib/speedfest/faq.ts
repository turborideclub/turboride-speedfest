import { PASSENGER } from "./bonuses"
import { CONTACT, KM_PER_CAR, DRIVE, inr } from "./catalog"
import { COMBO_PACKAGES, quote, type PriceConfig } from "./pricing"

/** FAQ copy from the prototype, with prices and counts taken from the live settings. */
export function buildFaq(cfg: PriceConfig & { entriesPerCar: number; daysToFill: number }, carCount: number) {
  const one = quote(1, cfg)
  const perCity = cfg.entriesPerCar * carCount
  return [
    {
      id: "what-you-get",
      question: "What do I get at Speedfest?",
      answer: `You choose 1 to ${carCount} supercars and drive ${DRIVE.lapsPerCar} laps in each, on a ${DRIVE.lapKm} km lap. That is ${KM_PER_CAR} km per car, or ${KM_PER_CAR * carCount} km if you drive all ${carCount}. With all ${carCount} cars you can choose a package of ${COMBO_PACKAGES.map((p) => p.laps).join(" or ")} laps per car.`,
    },
    {
      id: "city-race",
      question: "How does the city race work?",
      answer: `Every city has ${perCity} entries: ${cfg.entriesPerCar} for each of the ${carCount} cars. Cities are ranked by entries filled, and the first city to fill all ${perCity} hosts the first Speedfest.`,
    },
    {
      id: "payments",
      question: "When do I pay, and how much?",
      answer: `${inr(one.preReg)} per car today to pre-register. When your city fills its ${perCity} entries, pay ${cfg.secondPercent}% of the discounted price (${inr(one.second)} per car). We will notify you by email when it does. Pay the remaining ${inr(one.eventDay)} per car on event day. Total: ${inr(one.total)} per car including GST${cfg.discountPercent > 0 ? `, after the ${cfg.discountPercent}% Early Bird Discount` : ""}.`,
    },
    {
      id: "perks",
      question: "What do pre-registered drivers get?",
      answer: `${cfg.discountPercent > 0 ? `A ${cfg.discountPercent}% Early Bird Discount on every car (${inr(one.total)} instead of ${inr(cfg.pricePerCar)}), ` : ""}a free photoshoot, and COINRUSH game codes for a chance to win an iPhone 18 Pro Max.`,
    },
    {
      id: "game-codes",
      question: "How do the game codes work?",
      answer: `Turboride COINRUSH is our online racing game at ${CONTACT.gameUrl.replace("https://", "")}. You get 1 game code for each car you register. If you select all ${carCount} cars and choose to pay ${inr(one.preReg)} today, you get 1 game code. The top 10 scorers each win an iPhone 18 Pro Max. Note: winners are eligible for their prize only after completing their full payment.`,
    },
    {
      id: "city-not-filled",
      question: `What if my city does not fill its ${perCity} entries?`,
      answer: `If your city does not fill all its entries within ${cfg.daysToFill} days, you get a full refund. If you prefer, you can take an entry in another city of your choice instead.`,
    },
    {
      id: "eligibility",
      question: "What are the eligibility criteria to drive?",
      answer:
        "You need a valid physical Indian Driving License (LMV) or International Driving Permit (IDP) to show at the venue, and prior experience driving an automatic car.",
    },
    {
      id: "session-process",
      question: "What is the total experience duration and process?",
      answer: `The session is ${DRIVE.sessionMinutes} minutes per car. It has four steps: Driving License verification, a safety briefing, the drive with our safety pilot, and a media session for photos with the supercars.`,
    },
    {
      id: "venue",
      question: "Where will the drives take place? Is there a speed limit?",
      answer:
        "On an empty road or a highway with smooth tarmac and excellent visibility. Max speed limit is set as 150 km/hr for safety reasons. TurboRide focuses on safe, high-performance joyrides, not racing. Over-speeding or rash driving is strictly prohibited.",
    },
    {
      id: "passengers",
      question: "Can my spouse/friend/child ride with me during the session?",
      answer: `Yes, as a bonus when you select all ${carCount} cars; choose it during checkout. You can take a co-passenger (${PASSENGER.minAge}+ years) in up to ${PASSENGER.maxCars} cars. Only you can drive: no drive sharing.`,
    },
    {
      id: "supercar-experience",
      question: "Do I need prior supercar driving experience?",
      answer:
        "Not at all. If you have driven an automatic car before, our safety pilot gives you a cockpit walkthrough and real-time guidance.",
    },
    {
      id: "security-deposit",
      question: "Is a security deposit required?",
      answer: "No. We have a zero security deposit policy, with no hidden fees or post-drive holds.",
    },
    {
      id: "insurance",
      question: "Are the supercars insured?",
      answer:
        "Yes. Every car has comprehensive commercial insurance and a 20-point technical check before every session. You are still liable for damage if you drive negligently or do not follow the safety pilot's advice.",
    },
    {
      id: "event-date",
      question: "When is the event?",
      answer: `The venue and date will be announced once your city fills its ${perCity} entries.`,
    },
  ]
}
