// The star map: bodies on flat orbits around the sun, one for each level
#pragma once
#include "../original.h"

#define SMALL static inline __attribute__((always_inline))

enum { NEW = 1, PALETTE = 2, CLOSING_IN = 4, START = 8, LEFT_DOWN = 0x20, MENU_OPEN = 0x100 };  // star_map_flags
enum { STARS = 1, ORBIT = 2, PLANET = 5 };  // star_map_node.kind
enum { LEVELS = 25, SUN_LEVEL = 25 };
enum { WON = 1, OPEN = 4 };  // record of a level
enum { BEGINS = 1, RUNS = 3, ENDS = 4, LEFT = 5 };  // interface_state_3
enum { ZOOM = 30 };          // pictures of the flight into a level

SMALL int32_t *level_record(int level) { return (int32_t *)(campaign_record + 0x60 + 0xa4 * (level - 1)); }

SMALL void open_level(int level) { *level_record(level) |= OPEN; }

SMALL int next_random(void)
{
  uint32_t r = cosmetic_random * 0x24a1 + 0x24df;
  return cosmetic_random = r >> 13 | r << 19;
}

SMALL T_star_map_node *next_node(int kind)
{
  T_star_map_node *node = &star_map_nodes[star_map_node_count++];
  node->kind = kind;
  node->scale = 1;
  node->flags = 1;
  return node;
}

// The original calculates with 53 bits, like a double, and stores floats
SMALL double length_of(const float *a)
{
  return __builtin_elementwise_sqrt((double)a[0] * a[0] + (double)a[1] * a[1] + (double)a[2] * a[2]);
}

SMALL float cosine(float degrees) { return star_map_cosines[(int)(degrees * 16.0)]; }
SMALL float sine(float degrees) { return star_map_sines[(int)(degrees * 16.0)]; }

SMALL void copy_place(float *to, const float *from)
{
  for (int i = 0; i < 3; i++) to[i] = from[i];
}
