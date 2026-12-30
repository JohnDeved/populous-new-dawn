#include "star_map.h"

// 0047ed20
/* Whether a level (from 1) can be chosen: it is won or open */
int is_level_open(int level) { return (*level_record(level) & (WON | OPEN)) != 0; }
