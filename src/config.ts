/** The few things you might want to change. All the words live in src/content/story.ts. */
export const CONFIG = {
  /** Printed on the ticket. */
  ticketNumber: "0001",
  where: "somewhere with good coffee",
  /** Name of the image she saves or sends back. */
  fileName: "coffee-ticket.png",
  /**
   * Her answer goes to this Google Form, quietly. id: the XXXX in .../forms/d/e/XXXX/viewform;
   * the entry.NNN numbers come from the form's pre-filled link. Set id to "" to send nothing.
   */
  form: {
    id: "1FAIpQLSdEzJkVc0LhWiUyAmJzlD-RbrQ7wFyzYYXx0yY0bBWUJVxvlQ",
    answer: "entry.1980918653",
    where: "entry.681119533",
    when: "entry.1688707136",
    yes: "Yes ☕",
    no: "Maybe another time",
    noTimeYet: "(said yes, didn't pick a time)",
  },
};
