// How a level begins for a tribe: its record, its camera, and its Shaman.
#include "ai/ai.h"
#include "buildings/buildings.h"
#include "files/files.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "people/people.h"
#include "tribes/tribes.h"
#include "world/world.h"

// 0042c150
GAME_FUNCTION void number_tribes() {
  for (i32 number = 0; number < max_tribes; number++) game_state.tribes[number].index = number;
}

// 0042bf20
GAME_FUNCTION void reset_tribe_names() {
  constexpr i32 names[max_tribes] = {287, 296, 298, 297};
  for (i32 number = 0; number < max_tribes; number++)
    _swprintf(reinterpret_cast<wchar_t *>(game_state.tribe_names[number]), L"%s", texts[names[number]]);
}

/** All that the computer player of a tribe remembers. */
static void forget_computer_player(Tribe &tribe) {
  u8 *const end = tribe.unknown_5c9;
  for (u8 *byte = reinterpret_cast<u8 *>(tribe.tasks); byte < end; byte++) *byte = 0;
}

/** The player is human, and in a network game all are. */
static void choose_player_type(Tribe &tribe, bool is_player) {
  tribe.player_type = PlayerType::human;
  if (has(SessionFlag::network_game)) return;
  if (is_player) {
    forget_computer_player(tribe);
  } else {
    tribe.player_type = PlayerType::computer;
    init_computer_tribe(&tribe);
  }
}

// 0042b660
GAME_FUNCTION void init_tribe(i8 tribe) {
  Tribe &one = tribe_at(tribe);
  choose_player_type(one, i32(player_tribe) == tribe);
  one.shaman_guard_count = 0;
  one.shaman_guard_angle = 0;
  one.shaman_guards_changed = one.unknown_91c = 0;
  for (ObjectId &stone : one.reincarnation_stones) stone = ObjectId::none;
  one.active = 1;
  one.defeat_timer = 0;
  one.people_count = one.building_count = one.unused_count = 0;
  one.buildings = nullptr;

  one.mana = one.mana_pending = one.mana_available = 0;
  one.spell_progress_total = one.mana_rate_previous = 0;
  for (i32 &progress : one.spell_progress) progress = 0;
  for (u8 &casts : one.spells_cast) casts = 0;
  for (u16 &kills : one.kills) kills = 0;
  add_mana(&one, start_mana);

  if (one.player_type == PlayerType::computer) one.set(TribeFlag::uses_vehicles);
  else one.clear(TribeFlag::uses_vehicles);
  one.clear(TribeFlag::lost_by_script);
  one.clear(TribeFlag::won_by_script);
  one.clear(TribeFlag2::has_celebrated);
  one.clear(TribeFlag2::converts_vanish);
  one.clear(TribeFlag2::camera_places);
  one.clear(TribeFlag2::forced_attack);
  one.clear(TribeFlag2::attacks_shaman);
  if (has(LoadFlag::front_end)) return;
  one.clear(TribeFlag::site_wave_runs);
  one.clear(TribeFlag::has_started);
}

// 00419790
GAME_FUNCTION void reset_tribe_camera(Tribe *tribe) {
  if (!game_state.has(GameFlag::land_shaping)) {
    tribe->camera = {0, 0};
    tribe->camera_height = 0;
    tribe->camera_angle = 256;
  }
  render_state_flags |= u32(RenderStateFlag::camera_was_moved);
  if (const Object *const shaman = tribe->shaman) {
    tribe->camera = shaman->position.point();
    tribe->camera_height = shaman->position.height;
  }
  tribe->camera = corner_of_cell(tribe->camera.half_cell());
  tribe->camera.y += cell_size / 2;  // only on this axis is it the middle of the cell
}

// 00419810
GAME_FUNCTION void set_shaman_start_point(Tribe *tribe) {
  tribe->start = {0, 0, 0};
  if (const Object *const shaman = tribe->shaman) {
    const MapPoint middle = centre_of_cell(shaman->position.point().half_cell());
    tribe->start = {middle.x, middle.y, shaman->position.height};
  }
  const MapPoint site = tribe->start.point();
  mark_reincarnation_site(&site, TribeId(tribe->index), true);
}

// 00419880
GAME_FUNCTION void order_shaman_start(Tribe *tribe) {
  Object *const shaman = tribe->shaman;
  if (!shaman) return;
  const i16 order = allocate_person_order();
  if (order == 0) return;
  clear_person_orders(shaman);
  const MapPoint site = tribe->start.point();
  if (building_at_person(shaman, i8(BuildingModel::prison))) {
    change_state(*shaman, PersonState::in_prison);
    tribe->set(TribeFlag::no_reincarnation);
    mark_reincarnation_site(&site, TribeId::nobody, false);
    return;
  }
  u32 target = site.x | site.y << 16;
  fill_order(order, OrderCommand::shaman_start, &target, u8(OrderBit::by_program));
  attach_person_order(shaman, order, 0);
  cancel_obstacle_steering(shaman);
  change_state(*shaman, state_after_interruption(*shaman));
}

// 0041c0b0
GAME_FUNCTION void set_shamanless_casting(Tribe *tribe, i8 is_on) {
  if (!is_on) {
    tribe->clear(TribeFlag::casts_without_shaman);
    return;
  }
  tribe->set(TribeFlag::casts_without_shaman);
  Object *const shaman = tribe->shaman;
  if (!shaman) return;
  if (tribe->has(TribeFlag::has_started)) return delete_object(shaman);
  // She must still make her site, so until then nobody sees her
  shaman->set(Flag4::invisible);
  Object *const flash = create_object(Kind::effect, u8(EffectModel::conversion_flash), tribe->index, &shaman->position);
  if (flash) flash->as_effect.life = 64;
}

// 004199c0
GAME_FUNCTION void store_camera_position(CameraPlace *place) {
  const Tribe &player = tribe_of(player_tribe);
  place->camera = player.camera;
  place->camera_height = player.camera_height;
  place->camera_angle = player.camera_angle;
  place->pointer_x = screen_coord_3_x;
  place->pointer_y = screen_coord_3_y;
  place->draw_mode = draw_mode;
  place->flags |= 1;
}

// 004199b0
GAME_FUNCTION void empty_4199b0(void *) {}
