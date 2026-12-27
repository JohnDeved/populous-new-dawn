#include "buildings/buildings.h"
#include "records/state.h"
#include "world/world.h"

constexpr u8 coldest = 93;  // from here on the ground is not burnt any more. Fresh ground has 160 and more

enum class Fading : i8 { wipe = 1, step };

// 004509d0
GAME_FUNCTION void add_burnt_ground(BurntKind kind, PackedCell cell, u8 shape, u8 height) {
  BurntGround *free = nullptr;
  for (BurntGround &ground : game_state.burnt_ground) {
    if (ground.kind != BurntKind::none) continue;
    free = &ground;
    break;
  }
  if (!free) {
    free = game_state.burnt_ground;
    for (BurntGround &ground : game_state.burnt_ground)
      if (ground.age >= free->age) free = &ground;
    fade_burnt_ground(free, i8(Fading::wipe));
    game_state.burnt_ground_count--;
  }
  *free = {.age = 0, .kind = kind, .phase = BurntPhase::lasts, .shape = shape, .height = height, .cell = cell};
  game_state.burnt_ground_count++;
}

/** Whether a cell still burnt before this step. So the last step, which takes the flag away, counts too. */
static bool fade(Cell &cell, Fading how) {
  if (how != Fading::step) {
    cell.clear(CellFlag::burnt);
    return false;
  }
  if (cell.cliff < coldest - 1 || !cell.has(CellFlag::burnt)) return false;
  cell.cliff -= 2;
  if (cell.cliff < coldest) cell.clear(CellFlag::burnt);
  return true;
}

// 00450b30
GAME_FUNCTION u8 fade_burnt_ground(const BurntGround *ground, i8 how) {
  const HalfCell place = unpacked(ground->cell);
  bool is_cold = true;
  i32 radius;
  if (ground->kind == BurntKind::building_shape) {
    const ShapeEntry &shape = shapes[i8(ground->shape)];
    FoundCell cells[100];
    i32 count;
    shape_cells(ground->shape, ground->cell, cells, &count);
    for (i32 i = 0; i < count; i++)
      if (fade(*cells[i].cell, Fading(how))) is_cold = false;
    radius = larger((shape.width + 1) / 2, (shape.depth + 1) / 2) + 1;
  } else if (ground->kind == BurntKind::rectangle) {
    const i32 width = i8(ground->shape), depth = i8(ground->height);
    for (i32 y = 0; y < depth; y++)
      for (i32 x = 0; x < width; x++)
        if (fade(cell_at(place.moved(2 * x, 2 * y)), Fading(how))) is_cold = false;
    radius = larger(width, depth) + 1;
  } else {
    return true;
  }
  queue_terrain_update(u16(place.moved(2 * radius, 2 * radius).packed()), radius, true);
  return is_cold;
}

// 00450a70
GAME_FUNCTION void step_burnt_ground() {
  constexpr i32 interval = 16;
  if (game_state.turn % interval != 0 || game_state.burnt_ground_count == 0) return;
  for (BurntGround &ground : game_state.burnt_ground) {
    if (ground.kind == BurntKind::none) continue;
    ground.age += interval;
    if (ground.phase == BurntPhase::lasts) {
      if (ground.age >= dme_restore_time) ground.phase = BurntPhase::fades;
    } else if (ground.phase == BurntPhase::fades && fade_burnt_ground(&ground, i8(Fading::step))) {
      ground.phase = BurntPhase::gone;
    }
  }
  for (BurntGround &ground : game_state.burnt_ground) {
    if (ground.kind == BurntKind::none || ground.phase != BurntPhase::gone) continue;
    ground.kind = BurntKind::none;
    ground.phase = {};
    game_state.burnt_ground_count--;
  }
}
