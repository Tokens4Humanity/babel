# A family tree of religions

[Open the interactive tree](https://babel.tokens4humanity.com/religions) · [Open the source register](../manuscripts.md#family-tree-of-religions)

What can a grave tell us? At [Qafzeh](https://humanorigins.si.edu/evidence/behavior/burial/qafzeh-oldest-intentional-burial), human remains and ochre survive. The names, prayers and precise beliefs of the people who buried the dead are unknown. At [Göbekli Tepe](https://whc.unesco.org/en/list/1572/), the buildings survive. Neither site establishes a universal first religion. No line connects the two sites on the basis of age alone.

## How to read the chart

The [world view](https://babel.tokens4humanity.com/religions) puts separate starting points around an open center. Follow the lines outwards. Select a family or region to read names and dates on the same line. **By date** sorts the records by approximate historical anchors. Distance, angle and line thickness have no demographic or chronological meaning. Color helps locate related records. Two records can share a color without sharing an origin.

A branch follows a historical connection. It can trace a religious movement, a later community, a particular text or an archaeological witness. A dashed segment can mark a shared setting. In the world view, dashed lines also connect a selected record to other histories, including contact, influence and agreements. The text identifies the nature of the connection. Each record occupies one place in the diagram. Additional links preserve connections that a single parent cannot express. A regional filter can hide earlier connections that remain available in the record.

The date printed beside a record takes precedence over its sorting key. Where dating is contested, read the accompanying text. A text, an archaeological feature or an institution may be much younger than the tradition it attests. Some lines stop where our selection ends. Many living communities, oral histories and regional traditions still need coverage.

## Following a tradition to the present

Select a record to read its numbered history from the earliest evidence in that path to the present. The world view opens with [Rome and Catholicism](https://babel.tokens4humanity.com/religions/catholic) as an example. The side branches stay available. In a family view the numbers on the tree point to the matching entries in the timeline. Intervening events can change a practice, a text or an institution without forming a new branch. Select any stage to inspect its evidence.

For example, the [Ukrainian Greek Catholic path](https://babel.tokens4humanity.com/religions/ukrainian-catholic) follows the earlier Byzantine setting through the Union of Brest. It then follows the communities that accepted the union through suppression in 1946 and legal recognition in 1989. [Eastern Orthodoxy](https://babel.tokens4humanity.com/religions/orthodox) has its own continuing path. The chronology in each case uses the date anchors of the selected records. Estimated date ranges can overlap.

A dashed connector marks a historical setting. A change of setting can mean contact between communities or a movement arising in a wider culture. Numbering indicates order, with no ranking of religions by age or maturity. For an archaeological site the final step describes what survives or what researchers can establish today. Each path is a selection of documented moments and can grow as sources are added.

## How different histories meet

- [Second Temple Judaism](https://babel.tokens4humanity.com/religions/second-temple) provides a historical context for the [followers of Jesus](https://babel.tokens4humanity.com/religions/christianity). The chart also follows [rabbinic Judaism](https://babel.tokens4humanity.com/religions/rabbinic). Judaism has its own continuing history.
- [Rome and Constantinople](https://babel.tokens4humanity.com/religions/orthodox) grew apart over centuries. The [1965 joint declaration](https://www.vatican.va/content/paul-vi/en/speeches/1965/documents/hf_p-vi_spe_19651207_common-declaration.html) addressed the censures of 1054. Full communion remained unresolved. [Vatican II](https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_decree_19641121_unitatis-redintegratio_en.html) distinguishes recognition of sacraments from full communion.
- [Ukrainian Greek Catholics](https://babel.tokens4humanity.com/religions/ukrainian-catholic) are one example of a union affecting some communities while others continued separately. The [Eastern Catholic directory](https://babel.tokens4humanity.com/church/chart/east) tracks current and historical officeholders. Its [methodology](CHURCH.md) covers regional and jurisdictional overlap.
- The [1830 movement](https://babel.tokens4humanity.com/religions/restoration) started in the setting of American religious revivals. Its members describe a restoration. The historical setting does not imply a direct separation from the pope.
- For [Casa Branca](https://babel.tokens4humanity.com/religions/casa-branca), the chart records one community in Salvador and its Jeje-Nagô heritage. That community cannot stand for every house of Candomblé. The [Maya calendar](https://babel.tokens4humanity.com/religions/maya-calendar) gives another example of a living practice documented in a much wider tradition.

Where shown, communion with Rome identifies the present relationship of a church or tradition to the Catholic Church. This label cannot establish the legitimacy of another tradition, describe an individual’s faith or settle how every community understands its ancestry. The chart excludes such labels from ancient settings and from non-Christian traditions.

## Adding a record

The four files collect [regional traditions and archaeological evidence](../data/lineages-world.json), [West Asia and Egypt](../data/lineages-west.json), [South, East and Southeast Asia](../data/lineages-asia.json) and [Christianity and related movements](../data/lineages-christian.json). File boundaries are editorial. Records can connect across files.

Use a stable lowercase ID and a signed year for sorting. Translate the display date, name, short change (`stage`), and present-day outcome or evidence (`today`) into both interface languages. Keep the fuller historical context in `before` and `after` for readers opening the stage. A negative year indicates BCE. Give each record a source title and link, preferably including both primary evidence and independent historical scholarship. Identify whose interpretation is being described. Explain uncertainty beside the claim.

Put intermediate developments in `milestones`. Each item needs a later `year`, translated `date`, `name` and `stage`, and its own `sources`. Keep these in strictly increasing order. When crossing into a child record, the timeline includes only parent milestones earlier than the child’s start. Review that context for all affected branches. A shared event that still matters after a fork needs its own citation on each relevant path.

Use a null parent when the evidence does not justify a predecessor. Set `setting` for context rather than direct institutional descent. Add `links` for other documented connections. Keep search aliases separate from names. Run `python3 scripts/bundle.py`, `python3 scripts/catalog.py`, `node scripts/pages.mjs` and `node scripts/pages.mjs --check`. The build checks parent dates, cycles, duplicate IDs, missing translations and dangling links. Run `tests/religions.cjs` against a preview and inspect both interfaces.
