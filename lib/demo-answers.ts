import { SHOWCASE_QUESTION } from "@/lib/copy"

export type DemoAnswer = {
  sampleId: string
  question: string
  answer: string
}

/**
 * Cited answers for the fictional samples. Used when no chat key is set, or
 * when the live model fails on a known sample question. Citations refer to
 * the passages retrieval returns for that question, not to invented sources.
 */
export const DEMO_ANSWERS: DemoAnswer[] = [
  {
    sampleId: "voltline-catalog",
    question: SHOWCASE_QUESTION,
    answer:
      "The Voltline Trek Travel Mouse is the wireless mouse made for travel. It is a compact cordless mouse that slips into a laptop sleeve, runs on one AA cell, and stores a 2.4 GHz USB receiver in the body. [1]",
  },
  {
    sampleId: "voltline-catalog",
    question: "What does the Voltline Line mouse connect with?",
    answer:
      "The Voltline Line Wired Mouse connects with a braided USB cable that runs from the front lip to a USB-A plug. [1]",
  },
  {
    sampleId: "voltline-catalog",
    question: "mouse without cable",
    answer:
      "The catalog describes wireless mice with no cord. The Trek Travel Mouse is a compact cordless mouse for the road [1]. The Glide is a wireless mouse with no cord for everyday desk work [2].",
  },
  {
    sampleId: "harbor-pine-handbook",
    question: "Can I work from another country for a month?",
    answer:
      "Staff may work away from their home region for up to 30 consecutive days in a calendar year. Thirty consecutive days is the limit meant by a month away. Ask your manager at least two weeks before you go. The studio does not sponsor work permission, visas, or tax registrations for time away. [1]",
  },
  {
    sampleId: "harbor-pine-handbook",
    question: "How much parental leave do I get?",
    answer:
      "A parent who has worked here for at least 90 days may take 12 weeks of leave at full pay for the birth, adoption, or foster placement of a child. [2]",
  },
  {
    sampleId: "tidewatch-help-center",
    question: "How do status pages stay updated?",
    answer:
      "During an open incident, Tidewatch recommends an update every 30 minutes, even if the update is that the team is still looking. The status page is the public view of selected monitors. [1]",
  },
  {
    sampleId: "tidewatch-help-center",
    question: "What happens when a monitor fails?",
    answer:
      "When a monitor fails, Tidewatch can send an alert. Two failed checks in a row is the default, so a single blip stays quiet. The message includes the monitor name, the status code, the region that failed, and a link to the check. [2]",
  },
]

export function findDemoAnswer(sampleId: string | undefined, question: string): DemoAnswer | undefined {
  if (!sampleId) return undefined
  const needle = question.trim().toLowerCase()
  return DEMO_ANSWERS.find(
    (item) => item.sampleId === sampleId && item.question.trim().toLowerCase() === needle,
  )
}
