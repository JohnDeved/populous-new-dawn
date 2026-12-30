#include "star_map.h"

// 00412780
/* The palette of the panel and its texts is the one of a planet. Planets are drawn outside */
void load_star_map_planet(int level)
{
  uint32_t tribes, land;
  int32_t known, length;
  wchar_t name[128];
  char path[32];
  if (!read_level_info(level, name, &tribes, &known, &land)) land = 1;
  _sprintf(path, s_data_plspl0__c_dat_00599b8c, land < 10 ? land + '0' : land - 10 + 'a');
  file_name_validation(global_string_buffer, path);
  read_file_to_mem(global_string_buffer, pal0_mem, 0x400, &length);
  star_map_flags |= PALETTE;
}
