#include "records/state.h"
#include "world/world.h"

// Numbers with a fraction here have 16 bits behind the point

static constexpr i32 times(i32 a, i32 b) { return i64(a) * b >> 16; }

/** What the rain does at one corner. */
struct Corner {
  i32 height;
  i32 drop;  // to the corner that lies lowest around it, below 0 in a hollow
  i16 number;
  i16 target;  // the number of that corner
  i32 rain;    // from how many corners water comes here
};
static_assert(sizeof(Corner) == 16);

/** The square of land. It lies in memory for short use. */
struct Land {
  Corner *corners;
  i32 side;
  HalfCell first;

  Corner &at(i32 x, i32 y) const { return corners[y * side + x]; }
  Cell &cell(i32 x, i32 y) const { return cell_at(first.moved(2 * x, 2 * y)); }
  /** The corners inside, without the border. */
  int inside() const { return (side - 2) * (side - 2); }
  Corner &inner(int i) const { return at(i % (side - 2) + 1, i / (side - 2) + 1); }
};

/** Read the heights, and return the highest one. */
static i32 read_heights(const Land &land) {
  constexpr i32 under_water = -50 << 16;
  i32 highest = -99999;
  for (i32 y = 0; y < land.side; y++) {
    for (i32 x = 0; x < land.side; x++) {
      i32 height = land.cell(x, y).height << 16;
      // Water counts as deep, but not in the first corner: that one always is a new highest
      if (height > highest) highest = height;
      else if (height < 1) height = under_water;
      land.at(x, y) = {height, -1, i16(y * land.side + x), -1, 0};
    }
  }
  return highest;
}

/** Where the water runs from each corner. */
static void find_drops(const Land &land) {
  constexpr i32 diagonal = 0xb505;  // 1 / square root of 2
  const i32 side = land.side;
  const i32 around[8] = {-side, -1, 1, side, -side - 1, -side + 1, side - 1, side + 1};
  for (int i = 0; i < land.inside(); i++) {
    Corner &corner = land.inner(i);
    i32 deepest = -99999;
    for (int j = 0; j < 8; j++) {
      const Corner &next = (&corner)[around[j]];
      const i32 straight = corner.height - next.height;
      const i32 drop = j < 4 ? straight : times(straight, diagonal);
      if (drop <= deepest) continue;
      deepest = drop;
      corner.target = next.number;
    }
    corner.drop = deepest;
  }
}

/** Let the rain run down, from the highest corners to the lowest. Returns the most that comes to one corner. */
static i32 gather_rain(const Land &land, i32 highest) {
  constexpr i32 step = 2 << 16;
  i32 most = 0;
  for (i32 level = highest; level >= 0; level -= step) {
    for (int i = 0; i < land.inside(); i++) {
      const Corner &corner = land.inner(i);
      if (corner.height <= level && corner.height > level - step && corner.drop >= 0) {
        Corner &target = land.corners[corner.target];
        target.rain += corner.rain + 1;
        most = larger(most, target.rain);
      }
      most = larger(most, corner.rain);
    }
  }
  return most;
}

/** A factor of 0.75 to 1.25. */
static i32 random_factor() { return next_random(game_state.random) % 0x8000 + 0xc000; }

/** Corners lose height by rain and by slope. Most of what slides stays on the corner below. */
static void wash_down(const Land &land, i32 most_rain) {
  const i32 share = most_rain > 0 ? 65536 / most_rain : 0;
  for (int i = 0; i < land.inside(); i++) {
    Corner &corner = land.inner(i);
    if (corner.height <= 0 || corner.drop < 0) continue;
    i32 by_rain = 0;
    if (corner.rain > 1) {
      const i32 strength = times(times(corner.rain << 16, share) + 0x8000, corner.drop);
      by_rain = times(times(strength, 50000), random_factor());
    }
    const i32 by_slope = times(times(corner.drop, 4000), random_factor());
    corner.height -= by_rain + by_slope;
    land.corners[corner.target].height += times(by_slope, 0xc000);
  }
}

// 004983a0
GAME_FUNCTION void erode_terrain(u32 centre, i16 radius) {
  const i32 side = 2 * radius;
  const Land land{reinterpret_cast<Corner *>(big_temp_buffer), side, unpacked(PackedCell(centre)).moved(-side, -side)};
  const i32 highest = read_heights(land);
  if (highest <= 0) return;
  find_drops(land);
  wash_down(land, gather_rain(land, highest));
  for (i32 y = 0; y < side; y++) {
    for (i32 x = 0; x < side; x++) {
      Corner &corner = land.at(x, y);
      corner.height = larger(corner.height, 0);
      land.cell(x, y).height = corner.height >> 16;
    }
  }
  queue_terrain_update(centre, radius + 2, true);
  notify_terrain_objects(new_height, centre, radius + 2, i8(TribeId::nobody));
}
