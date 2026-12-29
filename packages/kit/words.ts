const adjectives =
  "agile airy bold brave breezy bright brisk calm candid cheery chilly civic clever cosmic cozy crafty crisp curious dainty daring dapper deft dizzy dreamy eager early earnest elegant fabled famous fancy fearless fleet fluffy fond frosty gallant gentle giddy glad gleaming golden graceful grand happy hardy hasty hidden honest humble jaunty jolly jovial keen kind lively lofty loyal lucid lucky lunar mellow merry mighty misty modest nimble noble patient peppy placid playful plucky polite proud quick quiet rapid regal roving rustic serene shiny silent silver sleepy snowy solar speedy stellar steady sturdy sunny swift tidy tranquil upbeat vivid wandering whimsical wise witty zesty".split(
    " ",
  );
const nouns =
  "tiger eagle shark panda otter falcon cobra moose raven lynx wolf bison heron viper puma hawk ember cedar maple aspen willow birch coral amber canyon harbor meadow summit valley island desert glacier comet nova orbit quartz granite cobalt onyx jade rally sprint dash surge drift flash spark blaze badger beaver camel condor crane dolphin ferret finch fox gecko ibex jaguar koala lemur llama magpie marmot osprey owl pelican penguin puffin quail rabbit robin salmon seal sparrow swan tapir toucan turtle walrus whale wombat yak zebra acorn clover fern juniper lotus orchid poppy sequoia thistle tulip bay brook cavern cliff cove delta dune fjord forest geyser grove lagoon mesa oasis prairie reef ridge river tundra volcano asteroid aurora beacon cosmos eclipse galaxy lantern meteor nebula planet pulsar quasar rocket saturn zenith basalt copper garnet marble opal pearl ruby sapphire topaz".split(
    " ",
  );

const pick = (from: string | string[]) => from[Math.floor(Math.random() * from.length)];

/** An adjective, a noun and 4 characters that skip look-alikes (0 o, 1 l i), like `brave-otter-k3xm`. */
export const randomTable = () => `${pick(adjectives)}-${pick(nouns)}-${Array.from({ length: 4 }, () => pick("23456789abcdefghjkmnpqrstuvwxyz")).join("")}`;
