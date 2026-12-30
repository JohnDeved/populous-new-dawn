// Helpers: things that nobody sees as an object, such as formations and bodies.
#include "buildings/buildings.h"
#include "combat/fights.h"
#include "movement/movement.h"
#include "objects/lists.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "people/people.h"
#include "tribes/tribes.h"

constexpr u16 post_model = 7;

static void init_formation(Object &formation) {
  enter_state(formation, HelperState::formation);
  add_to(tribe_of(formation.tribe).formations, formation);
  formation.motion_timer = (next_random(game_state.random) & 31) + 32;
}

static void init_panel_figure(Object &figure) {
  insert_in_own_cell(figure);
  set_object_model(figure, Drawing::panel_figure, 0);
  enter_state(figure, HelperState::panel_figure);
  if (const CreationArgs *given = take_creation_args(figure)) figure.as_panel_figure.panel = given->values[0];
}

static void init_menu_figure(Object &figure) {
  insert_in_own_cell(figure);
  enter_state(figure, HelperState::menu_figure);
  const CreationArgs *const given = take_creation_args(figure);
  const i32 model = given ? given->values[0] : i32(PersonModel::wild);
  set_person_animation(&figure, person_animation_rows[model]);
  figure.set(RenderFlag::jumps);
}

static void init_guard_post(Object &post) {
  enter_state(post, HelperState::guard_post);
  const MapPoint centre = centre_of_cell(post.position.point().half_cell());
  post.position.x = centre.x;
  post.position.y = centre.y;
  insert_in_own_cell(post);
  set_object_model(post, Drawing::model, post_model);
  add_terrain_light(&post, 3, 4, 0);
  post.set(RenderFlag::can_be_picked);
  post.as_guard_post.age = 0;
  guard_post_count++;
  evict_guard_posts(&post);
}

/** It takes over the look of a building that is gone. */
static void init_sinking_building(Object &helper) {
  const CreationArgs *const given = take_creation_args(helper);
  if (!given) return remove_object(&helper);
  const Object &building = *reinterpret_cast<const Object *>(given->values[0]);
  helper.angle = building.angle;
  helper.sprite = building.sprite;
  helper.render_flags = building.render_flags;
  helper.frame_time = building.frame_time;
  helper.frame = building.frame;
  helper.draw_type = building.draw_type;
  helper.morph = building.morph;
  helper.palette = building.palette;
  helper.as_building = building.as_building;  // the original leaves out the last three bytes, which no building uses
  helper.set(Flag3::makes_splashes);
  helper.clear(RenderFlag::stays_level);
  helper.clear(RenderFlag::can_be_picked);
  helper.substate = 0;
  helper.as_building.phase_timer = 80;
  guard_post_smoke_interval = 2;
  insert_in_own_cell(helper);
  change_object_state(&helper, u8(HelperState::sinking_building));
}

// 00500a30
HOOKABLE void init_internal_object(Object *helper) {
  switch (helper->helper_model) {
    case HelperModel::formation: return init_formation(*helper);
    case HelperModel::panel_figure: return init_panel_figure(*helper);
    case HelperModel::menu_figure: return init_menu_figure(*helper);
    case HelperModel::debris: return init_building_debris(helper);
    case HelperModel::fight: return init_fight(helper);
    case HelperModel::guard: return init_guard_helper(helper);
    case HelperModel::body: return init_body(helper);
    case HelperModel::guard_post: return init_guard_post(*helper);
    case HelperModel::wood_deliveries:
      enter_state(*helper, HelperState::wood_deliveries);
      return plan_wood_deliveries(helper);
    case HelperModel::sinking_building: return init_sinking_building(*helper);
    // Models that the finished game has no use for
    case HelperModel::beacon:
    case HelperModel::unused_soul:
    case HelperModel::formation_2:
    case HelperModel::unused_11:
    case HelperModel::unused_14:
    case HelperModel::unused_15:
    case HelperModel::unused_17: return remove_object(helper);
    case HelperModel::melee_encounter:
    case HelperModel::tower_beacon: return;
  }
}

// 00500e20
HOOKABLE void init_internal_object_state(Object *helper) {
  switch (helper->helper_state) {
    case HelperState::beacon: return place_on_ground(*helper);
    case HelperState::unused_soul: helper->substate = 0; return helper->set(Flag2::step_begins);
    case HelperState::fight: return init_fight_state(helper);
    case HelperState::body: return step_body(helper);
    default: return;
  }
}

static void step_wood_deliveries(Object &helper) {
  if (helper.motion_mode) {
    helper.motion_mode = 0;
    plan_wood_deliveries(&helper);
  }
  for (WoodSite &site : helper.as_wood_helper.sites)
    if (!find_living(site.object)) site.object = ObjectId::none;
}

// 00500ec0
HOOKABLE void step_internal_object(Object *helper) {
  switch (helper->helper_state) {
    case HelperState::menu_figure: {
      const i16 before = helper->angle;
      helper->angle = (before + 312) & 2047;
      helper->angle_change = turn_between(before, helper->angle);
      return place_on_ground(*helper);
    }
    case HelperState::debris: return step_building_debris(helper);
    case HelperState::body: return step_body(helper);
    case HelperState::guard_post: return step_guard_post(helper);
    case HelperState::wood_deliveries: return step_wood_deliveries(*helper);
    case HelperState::sinking_building: return step_sinking_building(helper);
    default: return;
  }
}
