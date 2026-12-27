// Whose ground it is: land around buildings, the sites of the Shamans and what towers see.
#include "buildings/buildings.h"
#include "records/state.h"
#include "world/world.h"

/** Some bytes of a cell have one bit per tribe in their high half. */
constexpr u8 high_bit(i32 tribe) { return 1 << ((tribe + 4) & 31); }

// 004f6cc0
GAME_FUNCTION void set_territory(const Object *building, i32 radius, i32 removes) {
  const u8 *half_widths = territory_rows_11;
  if (radius == 5) half_widths = territory_rows_5;
  else if (radius == 7) half_widths = territory_rows_7;
  else if (radius == 9) half_widths = territory_rows_9;
  else radius = 11;
  const u8 bit = high_bit(i32(building->tribe));
  const HalfCell centre = building->position.point().half_cell().corner();
  const HalfCell first = centre.moved(0, 2 * (1 - radius));
  for (i32 row = 0; row < 2 * radius - 1; row++) {
    // The widest row comes twice. So the shape reaches further to +y than to -y
    const i32 half = half_widths[row < radius ? row : 2 * radius - 1 - row];
    for (i32 x = -half; x <= half; x++) {
      Cell &cell = cell_at(first.moved(2 * x, 2 * row));
      if (!terrain_of(cell).is(Terrain::land)) continue;
      if (removes) cell.territory &= ~bit;
      else cell.territory |= bit;
    }
  }
}

// 004f6c20
GAME_FUNCTION void refresh_building_territory(Tribe *tribe) {
  if ((tribe->index * 8 + game_state.turn + 17) % 128 != 0) return;
  begin_marking(254);  // of no use here
  const i32 radius = tribe->player_type == PlayerType::computer ? tribe->defense_radius : 11;
  for (Object *building = tribe->buildings; building; building = building->next_in_list)
    set_territory(building, radius, false);
}

// 0044edb0
GAME_FUNCTION i32 cell_belongs_to_tribe(PackedCell cell_number, i32 tribe) {
  const Cell &cell = cell_at(cell_number);
  if (cell.building_id() == ObjectId::none)
    return cell.has(CellFlag::reincarnation_site) && (cell.site_and_towers & 0xf) - 1 == tribe;
  const Object &building = *find(cell.building_id());
  if (building.kind != Kind::building || i32(building.tribe) != tribe) return false;
  if (building.building_model == BuildingModel::wall) return false;
  return building.building_state != BuildingState::damaged ||
         type_of_building(building).has(BuildingTypeFlag::counts_unfinished);
}

// 0044eca0
GAME_FUNCTION i32 own_ground_on_ring(PackedCell centre, i32 tribe, i32 radius) {
  constexpr i32 step_x[4] = {2, 0, -2, 0}, step_y[4] = {0, 2, 0, -2};
  HalfCell place = unpacked(centre).moved(-2 * radius, -2 * radius);
  for (int side = 0; side < 4; side++) {
    for (i32 step = 0; step < 2 * radius; step++) {
      place = place.moved(step_x[side], step_y[side]);
      if (cell_belongs_to_tribe(place.packed(), tribe)) return true;
    }
  }
  return false;
}

// 0044ff80
GAME_FUNCTION void mark_reincarnation_site(const MapPoint *point, TribeId tribe, i8 is_site) {
  FoundCell cells[100];
  i32 count;
  list_cells_around(point, cells, &count);
  for (i32 i = 0; i < count; i++) {
    // Each cell and the eight around it
    for (int j = 0; j < 9; j++) {
      Cell &cell = cell_at(corner_around(unpacked(cells[i].place), j));
      if (cell.building_id() != ObjectId::none) continue;
      cell.site_and_towers = (cell.site_and_towers & 0xf0) | (i32(tribe) + 1);
      if (is_site == 1) cell.set(CellFlag::reincarnation_site);
      else cell.clear(CellFlag::reincarnation_site);
    }
  }
  if (!has(LevelFlag::fog) || is_site != 1 || tribe != player_tribe) return;
  const u8 search = start_cell_search(SearchType::rings, 0, 0, 7);
  if (search == 0) return;
  const HalfCell centre = point->half_cell().corner();
  for (i32 x, y; next_search_cell(search, &x, &y);) reveal_cells(reveal_cell, centre.moved(2 * x, 2 * y).packed());
  end_cell_search(search);
}

/** Marks of a manned tower. A Spy sees who comes in disguise, a Warrior calls others. */
static void mark_view(const Object &tower, i32 tribe) {
  const u8 radius = tower_view_radius(&tower);
  if (radius == 0) return;
  bool has_spy = false, has_warrior = false;
  for (i32 slot = 0; slot < type_of_building(tower).slots; slot++) {
    const Object *const person = find_living(tower.as_building.occupants[slot]);
    if (!person) continue;
    if (person->person_model == PersonModel::spy) has_spy = true;
    if (person->person_model == PersonModel::warrior) has_warrior = true;
  }
  const u8 search = start_cell_search(SearchType::rings, 0, 0, radius);
  if (search == 0) return;
  const HalfCell centre = tower.position.point().half_cell().corner();
  for (i32 x, y; next_search_cell(search, &x, &y);) {
    Cell &cell = cell_at(centre.moved(2 * x, 2 * y));
    cell.site_and_towers |= high_bit(tribe);
    if (has_spy) cell.territory |= 1 << tribe;
    if (has_warrior) cell.category |= high_bit(tribe);
  }
  end_cell_search(search);
}

// 00502090
GAME_FUNCTION void mark_tower_coverage(u8 tribes) {
  for (Cell &cell : game_state.cells) {
    cell.site_and_towers &= ~(tribes << 4);
    cell.territory &= ~tribes;
    cell.category &= ~(tribes << 4);
  }
  for (i32 tribe = 0; tribe < game_state.tribe_count; tribe++) {
    if (!(tribes >> tribe & 1)) continue;
    for (const Object *building = game_state.tribes[tribe].buildings; building; building = building->next_in_list)
      if (building->building_model == BuildingModel::guard_tower && building->as_building.inside != 0)
        mark_view(*building, tribe);
  }
}

static void clear_vehicle_marks(NavigationFlag of_first_tribe, i32 tribe) {
  const u32 mark = u32(of_first_tribe) << tribe;
  for (Object *o = objects_active; o; o = o->next)
    if (o->kind == Kind::vehicle) o->as_vehicle.navigation_flags &= ~mark;
}

// 004f7660
GAME_FUNCTION void clear_vehicle_park_marks(const Tribe *tribe) {
  clear_vehicle_marks(NavigationFlag::first_park_mark, tribe->index);
}

// 004f76a0
GAME_FUNCTION void clear_vehicle_fetch_marks(const Tribe *tribe) {
  clear_vehicle_marks(NavigationFlag::first_fetch_mark, tribe->index);
}
