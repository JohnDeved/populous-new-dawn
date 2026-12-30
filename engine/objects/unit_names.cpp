// The names that the makers of the game used for their objects.
#include "files/files.h"
#include "objects/objects.h"

static constexpr const wchar_t *unknown_name = L"???";

static constexpr const wchar_t *kind_names[object_kinds] = {unknown_name, L"PERSON",  L"BUILDING", L"CREATURE",
                                                            L"VEHICLE",   L"SCENERY", L"GENERAL",  L"EFFECT",
                                                            L"SHOT",      L"SHAPE",   L"INTERNAL", L"SPELL"};

/** By kind and model. nullptr stands for a model without a name. */
constexpr int most_models = 94;
// clang-format off
static constexpr const wchar_t *model_names[object_kinds][most_models] = {
    {},
    // Person
    {nullptr, L"Wild", L"Brave", L"Warrior", L"Religious", L"Spy", L"Super Warrior", L"Medicine Man",
     L"Angel of Death"},
    // Building
    {nullptr, L"Tepee", L"Tepee Stage 2", L"Tepee Stage 3", L"Drum Tower", L"Temple", L"Spy Train", L"Warrior Train",
     L"Super W Train", L"Reconversion Centre", L"Wall", L"Gate", L"Ignore", L"BoatHut 1", L"BoatHut 2", L"AirHut 1",
     L"AirHut 2", L"Guard Post", L"Library", L"Prison"},
    // Creature
    {nullptr, L"Bear", L"Buffalo", L"Wolf", L"Eagle", L"Rabbit", L"Beaver", L"Fish"},
    // Vehicle
    {nullptr, L"Boat 1", L"Boat 2", L"Airship 1", L"Airship 2"},
    // Scenery
    {nullptr, L"Mass Tree", L"Special Tree 1", L"Special Tree 2", L"Mass Fruit Tree", L"Special Fruit Tree 1",
     L"Special Fruit Tree 2", L"Plant 1", L"Plant 2", L"Head", L"Fire", L"Wood Pile", L"Reincarnation Pillar",
     L"Rock", L"Portal", L"Island", L"Bridge", nullptr, L"Top Level Scenery", L"Sub Level Scenery"},
    // General
    {nullptr, L"Light", L"Discovery", L"Debug Static", L"Debug Flying", L"Debug Flag", L"Trigger", nullptr, nullptr,
     nullptr, L"DiscoveryMarker"},
    // Effect
    {nullptr, L"Simple_blast", L"Sprite_circles", L"Smoke", L"Lightning_elem", L"Burn_cell_obstacles",
     L"Flatten_land", L"Move_rs_pillar", L"Prepare_rs_land", L"Sphere_explode_1", L"Fireball", L"Firecloud",
     L"Ghost_army", L"Invisibility", L"Explode_bldg_partial", L"Volcano", L"Hypnotism", L"Lightning_bolt", L"Swamp",
     L"Angel_of_death", L"Whirlwind", L"Insect_plague", L"Firestorm", L"Erosion", L"Land_bridge", L"Wrath_of_god",
     L"Earthquake", L"Fly_thingummy", L"Sphere_explode_and_fire", L"Big_fire", L"Lightning", L"Flatten", L"General",
     L"Shape_sparkle", L"Lava_flow", L"Volcano_explosions", L"Purify_land", L"Unpurify_land", L"Explosion_1",
     L"Explosion_2", L"Lava Square", L"Whirlwind_element", L"Lightning_strand", L"Whirlwind_Dust", L"Raise_land",
     L"Lower_land", L"Hill", L"Valley", L"Place_tree", L"Rise", L"Dip", L"Rein rock debris", L"Clear mapwho",
     L"Place shaman", L"Place wild man", L"Building smoke", L"Much_Simpler_blast", L"Tumbling branch",
     L"Conversion flash", L"Hypnosis flash", L"Sparkle", L"Small Sparkle", L"Explosion_3", L"Rock Explosion",
     L"Lava gloop", L"Splash", L"Smoke cloud", L"Smoke cloud constant", L"Fireball 2", L"Ground shockwave",
     L"Orbiter", L"Big Sparkle", L"Meteor", L"Convert Wild", L"Bldg smoke (full)", L"Bldg smoke (part)",
     L"Bldg damaged smoke", L"Delete RS Pillars", L"Spell Blast", L"Firestorm smoke", L"Player dead",
     L"Reveal Fog Area", L"Shield", L"Boat Hut Repair", L"Swamp reeds", L"Swamp mist", nullptr, L"Bloodlust",
     L"Teleport", L"Atlantis Set", L"Atlantis Invoke", L"Statue To AOD", L"Fill Spell One Shots", L"Fire Roll Elem"},
    // Shot
    {nullptr, L"Standard Shot", L"Standard Shot 2", nullptr, L"Fireball Shot", nullptr, nullptr,
     L"Volcano Small Fireball Shot", L"Volcano Big Fireball Shot"},
    // Shape
    {},
    // Internal
    {nullptr, L"Formation", L"Beacon", L"TID", L"Soul Convert", L"MM Attract", L"Formation", L"Obj Face", L"Fight",
     L"Pre Fight", L"Guard Control", nullptr, L"Soul Convert 2", L"DT Beacon", nullptr, nullptr,
     L"Guard Post Display", nullptr, L"Wood Distrib", L"Sinking Bldg"},
    // Spell
    {nullptr, L"Burn Spell", L"Blast Spell", L"Lightning Bolt", L"Whirlwind", L"Insect Plague", L"Invisibility",
     L"Hypnotism", L"Firestorm", L"Ghost Army", L"Erosion", L"Swamp", L"Land Bridge", L"Angel of Death",
     L"Earthquake", L"Flatten Land", L"Volcano", L"Convert Wild", L"Armageddon", L"Shield", L"Blood Lust", L"Teleport"},
};
// clang-format on

// 00401bf0
HOOKABLE void get_unit_name(u16 kind, u16 model, wchar_t *kind_name, wchar_t *model_name) {
  _wcscpy(kind_name, unknown_name);
  _wcscpy(model_name, unknown_name);
  if (kind == 0 || kind >= object_kinds) return;
  _wcscpy(kind_name, kind_names[kind]);
  if (model < most_models && model_names[kind][model]) _wcscpy(model_name, model_names[kind][model]);
}
// Compared once, see issue 1872
