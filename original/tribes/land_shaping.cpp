// Network games can begin with a building phase of 120 seconds: no Shamans, and other spells to shape the land.
#include "draw/draw.h"
#include "effects/effects.h"
#include "interface/interface.h"
#include "objects/objects.h"
#include "people/people.h"
#include "script/script.h"
#include "spells/spells.h"
#include "tribes/tribes.h"
#include "world/world.h"

constexpr i32 usual_turns_per_second = 12;

/** The place of the Shaman becomes the new site. She goes, and so do the old stones. */
static void clear_site(Tribe &tribe) {
  const MapPoint old_site = tribe.start.point();
  mark_reincarnation_site(&old_site, TribeId::nobody, false);
  Position site = tribe.start;
  if (tribe.shaman) {
    site = tribe.shaman->position;
    remove_person(tribe.shaman);
  }
  for (const ObjectId stone : tribe.reincarnation_stones)
    if (Object *const old = find_living(stone)) delete_object(old);
  tribe.clear(TribeFlag::site_wave_runs);
  tribe.start = site;
}

/** Like the opening walk of the Shaman, but all at once. */
static void make_site(Tribe &tribe, i32 number) {
  const MapPoint site = tribe.start.point();
  const HalfCell middle = site.half_cell().corner();
  u32 around[4];
  wrapped_cell_rectangle(around, middle.moved(-5, -5).packed(), middle.moved(5, 5).packed());
  tribe.site_height = average_height(around) + 10;
  const Position place{site.x, site.y, tribe.site_height};
  create_object(Kind::effect, u8(EffectModel::site_wave), number, &place);
  mark_reincarnation_site(&site, TribeId(number), true);
  for (int i = 0; i < 8; i++) {
    const i8 *const offset = reincarnation_offsets[i];
    const MapPoint at = centre_of_cell(middle.moved(offset[0], offset[1]));
    const Position foot{at.x, at.y, calc_point_height(at.x, at.y)};
    const Object *const stone = create_object(Kind::scenery, u8(SceneryModel::reincarnation_stone), number, &foot);
    if (stone) tribe.reincarnation_stones[i] = stone->id;
  }
}

/** Put the stores of all spells away, and give out those for this phase. */
static void swap_spells(Tribe &tribe, i32 number) {
  for (i32 spell = 1; spell < spell_models; spell++) {
    const u8 shots = get_spell_stock(number, spell);
    const u8 gifts = get_gift_count(number, spell);
    tribe.saved_stock[spell] = gifts << 4 | shots;
    set_spell_stock(number, spell, spell_table[spell].shaping_max_stock);
  }
}

static void look_at(Tribe &player, MapPoint point) {
  player.camera = point;
  player.camera_angle = 0;
  set_star_camera(&player.camera);
  rebuild_all_near_tiles = 1;
}

// 0041c140
GAME_FUNCTION void begin_land_shaping() {
  if (game_state.has(GameFlag::land_shaping)) return;
  game_state.set(GameFlag::land_shaping);
  game_state.land_shaping_end_turn = land_shaping_seconds * usual_turns_per_second + game_state.turn;
  recount_tribes();
  for (i32 number = 0; number < max_tribes; number++) {
    Tribe &tribe = game_state.tribes[number];
    if (!tribe.active) continue;
    clear_site(tribe);
    make_site(tribe, number);
    swap_spells(tribe, number);
    const MapPoint site = tribe.start.point();
    if (has(LevelFlag::fog) && i32(player_tribe) == number) reveal_cells(5, site.half_cell().corner().packed());
    if (tribe.index == i32(player_tribe)) look_at(tribe_of(player_tribe), site);
  }
  close_panel(fixed_panel);
  disable_followers_tab();
  disable_buildings_tab();
  choose_spells_panel(true);
  open_panel(fixed_panel);
  show_spells_tab();
}

// 0041c6d0
GAME_FUNCTION void step_land_shaping() {
  if (!game_state.has(GameFlag::land_shaping)) return;
  if (game_state.land_shaping_end_turn - game_state.turn < u32(usual_turns_per_second)) end_land_shaping();
}

static void bring_back_shaman(Tribe &tribe, i32 number) {
  if (tribe.shaman) remove_person(tribe.shaman);
  create_object(Kind::person, u8(PersonModel::shaman), number, &tribe.start);
  tribe.clear(TribeFlag::site_wave_runs);
  Object *const wave = create_object(Kind::effect, u8(EffectModel::site_wave), number, &tribe.start);
  if (wave) wave_converts_wild(wave);
}

static void restore_spells(const Tribe &tribe, i32 number) {
  for (i32 spell = 1; spell < spell_models; spell++) {
    set_spell_stock(number, spell, tribe.saved_stock[spell] & 15);
    set_gift_count(number, spell, tribe.saved_stock[spell] >> 4);
  }
}

static bool glides_to(MapPoint place) {
  return camera_glides && place.x == camera_goal_x && place.y == camera_goal_y && camera_goal_angle == -1;
}

/** The camera goes to the player's Shaman, whatever else moved it. */
static void show_shaman(MapPoint place) {
  if (!glides_to(place)) {
    camera_glides = 0;
    plan_camera_motion(&place, 0xffff);
  }
  cancel_flyby();
  game_state.camera_follow_flags &= ~2;
  game_state.camera_follows = 0;
  camera_spin = 0;
}

// 0041c520
GAME_FUNCTION void end_land_shaping() {
  if (!game_state.has(GameFlag::land_shaping)) return;
  recount_tribes();
  for (i32 number = 0; number < max_tribes; number++) {
    Tribe &tribe = game_state.tribes[number];
    if (!tribe.active) continue;
    bring_back_shaman(tribe, number);
    restore_spells(tribe, number);
  }
  game_state.clear(GameFlag::land_shaping);
  Tribe &player = tribe_of(player_tribe);
  set_pointer_tool(0, &player);
  if (player.shaman) show_shaman(player.shaman->position.point());
  close_panel(fixed_panel);
  choose_spells_panel(false);
  show_spells_tab();
  enable_all_tabs();
  open_panel(fixed_panel);
}
