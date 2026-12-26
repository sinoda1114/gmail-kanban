import { describe, expect, it } from "vitest";
import { isStaleSubscriptionEvent } from "../billing-limits";

const pro = { plan: "pro", status: "active", stripeSubscriptionId: "sub_new" };

describe("isStaleSubscriptionEvent", () => {
  it.each(["canceled", "past_due"])(
    "有効な契約があるとき、別の契約の %s は無視する",
    (status) => {
      expect(
        isStaleSubscriptionEvent(pro, { subscriptionId: "sub_old", status })
      ).toBe(true);
    }
  );

  it("いまの契約の解約と、別の契約の開始は反映する", () => {
    expect(
      isStaleSubscriptionEvent(pro, { subscriptionId: "sub_new", status: "canceled" })
    ).toBe(false);
    expect(
      isStaleSubscriptionEvent(pro, { subscriptionId: "sub_old", status: "active" })
    ).toBe(false);
  });

  it("契約の記録が無いか、解約済みなら、新しい契約の途中経過を反映する", () => {
    const incoming = { subscriptionId: "sub_new", status: "past_due" };
    expect(isStaleSubscriptionEvent(null, incoming)).toBe(false);
    expect(
      isStaleSubscriptionEvent(
        { plan: "free", status: "canceled", stripeSubscriptionId: "sub_old" },
        incoming
      )
    ).toBe(false);
  });
});
