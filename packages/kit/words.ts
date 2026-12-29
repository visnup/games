const adjectives =
  "agile airy avid azure blue bold brave brisk calm civic cozy crisp cute deep deft dizzy eager early fair fancy fast fine fleet free fresh giddy glad gold grand great green grey happy hardy hasty jazzy jolly keen kind lilac lofty loyal lucid lucky lunar lush merry misty neat nice noble peppy pink plush prime proud pure quick quiet rapid rare regal rich ripe rosy royal ruby sage sharp shiny sleek slim smart snowy snug soft solar spry suave sunny sweet swift tame teal tidy tiny trim vast vivid warm wavy wild windy wise witty zany zesty zippy".split(
    " ",
  );
const nouns =
  "acorn agate amber ant anvil arch arrow aspen banjo bat bay beach bear bee bell beryl birch bison blaze boar boat brass brick brook bud cacao camel canoe cape carp cat cedar cello chime clam clay cliff cloud coast cobra colt comet coral cove crab crag crane creek crow cub daisy dale dash dawn deer delta dingo dodo dove drift drum duck dune dusk eagle eel egret elk elm ember emu fawn fern field fig finch fish fjord flash flint flute fog fox frog frost gale gecko glade glen goat goose grape grove gulf gull gully hare harp hawk hazel hen heron hill hippo holly horse hyena ibex iris iron isle ivy jade kelp kite kiwi knoll koala koi lake lamp lark leaf lemon lemur lily lime lion llama loon lotus lute lynx lyre mango maple marsh melon mesa mink mint mist mole moon moor moose moss moth mouse mule newt night nova oak oasis olive onyx opal orbit orca oryx otter owl palm panda path peach peak pear pearl pika pine plum pond pony pool poppy port puma quail quill raft rain rally ram raven reed reef rhino ridge river robin rock rose sail sand scarf sea seal shark shoal shore sky slate sloth snail snow spark squid stag star steel stone stork storm sun surf surge swan tapir tern thyme tide tiger toad topaz trail trout tulip tuna vale vine viper wagon wave whale wheat wind wolf wood wren yak zebra zinc".split(
    " ",
  );

const pick = (from: string | string[]) => from[Math.floor(Math.random() * from.length)];

/** An adjective, a noun and 4 characters that skip look-alikes (0 o, 1 l i), like `brave-otter-k3xm`. */
export const randomTable = () => `${pick(adjectives)}-${pick(nouns)}-${Array.from({ length: 4 }, () => pick("23456789abcdefghjkmnpqrstuvwxyz")).join("")}`;
