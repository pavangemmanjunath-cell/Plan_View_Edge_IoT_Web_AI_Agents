# Problem statement and sources (for the PPT, not for the website)

Written in our own words. On a slide, give the fact and a short source line, such as "Source: LiveLaw, 11 December 2026". Do not paste article text, photos, logos or video frames. Open each link and check the figure again before you present it.

## Problem in one sentence

When the booking desk, the buses and the gates do not work to the same number, a daily limit exists on paper but not on the hill.

## The one real example behind the film

The film, the website and the Devpost entry name no real place and quote no news figures. This table is background research for you only, in case a judge asks where the problem comes from. Do not publish it as part of the entry.

| Fact | Source |
| --- | --- |
| The place is Sabarimala in Kerala. The court's limit was 90,000 people a day. Police proposed 4,000 an hour in 18 open hours and 3,000 in 6 closed hours. | [LiveLaw](https://www.livelaw.in/high-court/kerala-high-court/kerala-high-court-orders-strict-enforcement-of-90000-daily-cap-at-sabarimala-562124) |
| On 7 December police counted 1,11,658 arrivals, against 70,932 online bookings. | [LiveLaw](https://www.livelaw.in/high-court/kerala-high-court/kerala-high-court-orders-strict-enforcement-of-90000-daily-cap-at-sabarimala-562124) |
| 1,63,762 people had checked in on a date other than the one they booked. 19,821 slips could not be read on 7 December. | [Verdictum](https://www.verdictum.in/kerala-high-court/in-re-travancore-devaswom-board-request-for-transparent-execution-of-sponsored-works-at-sabarimala-through-tender-procedures-1627528) (search extract), [LawChakra](https://lawchakra.in/high-court/kerala-high-court/sabarimala-pilgrim-cap-order/) |
| About 4,000 to 6,000 people a day came with no booking. | [LawChakra](https://lawchakra.in/high-court/kerala-high-court/sabarimala-pilgrim-cap-order/) |
| Booking on the spot stopped there from 25 December. | [ANI](https://www.aninews.in/news/national/general-news/keralam-hc-suspends-sabarimala-spot-booking-from-dec-25-amid-heavy-rush-virtual-queue-registration-mandatory20261224022638/) (search extract) |

These are reports of what police told the court. They blame nobody, and neither should we. Do not say that EqualView would have prevented it: say that it is a simulation of a general problem.

## Energy

| Assumption | Where it comes from |
| --- | --- |
| 0.7 kg of CO₂ for each kWh of grid power | Our rounded assumption. India's Central Electricity Authority published a grid average of 0.79 for 2019-20 ([CEA](https://cea.nic.in/api/cdm-report-version/view-pdf/en/68)). We could not open the newest edition, so check it before you quote a number. |
| Pod mass, rail length, level power, sun hours, wind output | Our own design assumptions in `web/src/energy.js` |

## Claims we could not check, so leave them out

- Waits of 12 to 20 hours, and the climbing of barricades on 17 December: the links were social media posts.
- Parking capacity falling from 15,000 to 7,500: the article could not be opened.

## How EqualView answers each problem

| Problem | Agent | What it does |
| --- | --- | --- |
| More arrivals than the limit | Arrival Bus Desk (a second website) | Spaces departures to the hourly limit |
| People without a pass, or on the wrong day | Virtual queue agent | Offers a new time at the base camp, before the climb |
| Wet or damaged QR slips | Virtual queue agent | Uses a five-letter code that can be read out, and notices a wrong letter |
| Hours of waiting on the road | Virtual queue agent | Gives an exact pod time and entrance, and says when to leave home |
| Families who miss their time | Virtual queue agent | Moves the same pass to the next pod, from a 2% reserve in every hour |
| Bulk booking and resale | Virtual queue | Two passes a visitor, and cancelled places go to the waiting list |
| Alarms in the crowd | Safety agent | Plans lifts and teams, and waits for a person to approve |

The two-pass rule counts passes in one browser. A real system would need a server and a check that respects privacy.
