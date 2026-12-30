#include "buildings/buildings.h"
#include "records/state.h"
#include "world/world.h"

static bool has_blocking_scenery(const Cell &cell) {
  if (!cell.has(CellFlag::scenery)) return false;
  for (const Object *o = first_in(cell); o; o = next_in_cell(*o))
    if (o->kind == Kind::scenery && type_of_scenery(*o).has(SceneryTypeFlag::blocks_building)) return true;
  return false;
}

// 0044fa50
HOOKABLE u8 cell_has_blocking_scenery(PackedCell cell) { return has_blocking_scenery(cell_at(cell)); }

// 0044f220
HOOKABLE u8 neighbors_clear(PackedCell cell_number, i16 own_building, i8 tribe) {
  const HalfCell first = unpacked(cell_number).moved(-2, -2);
  bool is_clear = true;
  for (i32 y = 0; y < 3; y++)
    for (i32 x = 0; x < 3; x++) {
      const Cell &cell = cell_at(first.moved(2 * x, 2 * y));
      const ObjectId id = cell.building_id();
      if (id == ObjectId::none || i32(id) == own_building) continue;
      if (cell.has(CellFlag::building) || !is_foreign_tower_plan(find(id), tribe)) is_clear = false;
    }
  return is_clear;
}

static bool is_too_steep_for(BuildingModel model, PackedCell cell) {
  const bool needs_shore = building_types[i32(model)].has(BuildingTypeFlag::needs_shore);
  const i32 range = terrain_cell_height_range(cell);
  return range > (needs_shore ? boat_hut_alt_diff2 : build_alt_diff2);
}

static bool is_flat_around(BuildingModel model, HalfCell place) {
  for (i32 i = 0; i < 9; i++)
    if (is_too_steep_for(model, place.moved(i % 3 * 2 - 2, i / 3 * 2 - 2).packed())) return false;
  return true;
}

static bool is_land_around(HalfCell place) {
  for (i32 i = 0; i < 9; i++)
    if (!terrain_of(cell_at(place.moved(i % 3 * 2 - 2, i / 3 * 2 - 2))).is(Terrain::land)) return false;
  return true;
}

// 0044ee50
HOOKABLE bool building_cell_valid(Tribe *tribe, u32 cell_number, u8 shape, BuildingModel model, u32 own_building,
                                       i8 tests_around) {
  const PackedCell number{u16(cell_number)};
  const HalfCell place = unpacked(number);
  const Cell &cell = cell_at(place);
  const bool in_the_way = has_blocking_scenery(cell);
  if (in_the_way) tribe->set(TribeFlag::scenery_in_the_way);
  if (in_the_way || cell.has(CellFlag::reincarnation_site) || cell.has(CellFlag::burnt)) {
    if (cell.has(CellFlag::reincarnation_site)) tribe->set(TribeFlag::site_in_the_way);
    if (cell.has(CellFlag::burnt)) tribe->set(TribeFlag::ground_is_burnt);
    return false;
  }

  const bool sees_everything = has(SessionFlag::network_game) || tribe->player_type == PlayerType::computer;
  if (!sees_everything && has(LevelFlag::fog) && !cell.has(CellFlag::explored)) {
    tribe->set(TribeFlag::not_explored);
    return false;
  }
  const ObjectId id = cell.building_id();
  if (id != ObjectId::none && id != ObjectId(own_building) &&
      !(cell.has(CellFlag::plan) && is_foreign_tower_plan(find(id), tribe->index))) {
    tribe->set(TribeFlag::building_in_the_way);
    return false;
  }
  if (model == BuildingModel::wall) {
    terrain_cell_height_range(number);  // the original asks for it and then refuses all the same
    return false;
  }
  if (tests_around ? !is_flat_around(model, place) : is_too_steep_for(model, number)) {
    tribe->set(TribeFlag::too_steep);
    return false;
  }
  if (!neighbors_clear(number, own_building, tribe->index)) {
    tribe->set(TribeFlag::building_in_the_way);
    return false;
  }

  // The parts of a dock may stand in the water. The others need land on all sides
  const bool is_part_of_dock = shape & ~(u8(ShapeCell::building) | u8(ShapeCell::corner) | u8(ShapeCell::border));
  if (is_part_of_dock) {
    const bool is_boat_house = model == BuildingModel::boat_house || model == BuildingModel::second_boat_house;
    if (!is_boat_house || !(shape & u8(ShapeCell::dock_land))) return true;
    return terrain_of(cell).is(Terrain::land) && has_non_land(number, 2);
  }
  if (is_land_around(place)) return true;
  tribe->set(TribeFlag::water_in_the_way);
  return false;
}
