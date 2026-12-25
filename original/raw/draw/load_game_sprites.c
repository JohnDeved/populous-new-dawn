#include "../original.h"

// 0042a770
/* Load a set of people and effect sprites, with the memory for the screen and big_temp_buffer, then
   lay out what depends on the resolution */

char load_game_sprites(int set,int width,int height)

{
  int screen_size;
  int polygon_size;
  char loaded;
  int horizon;

  if (set == DAT_0059c76c) {
    return 1;
  }
  free_person_sprites();
  polygon_size = width * height;
  screen_size = polygon_size;
  if (screen_size < 64001) {
    screen_size = 64000;
  }
  if (polygon_size < 0xc8001) {
    polygon_size = 0xc8000;
  }
  loaded = 1;
  if (set == 0) {
    _BScreen_sprite2_005a4f70.obj_size = screen_size;
    _PolyPool_sprite_005a5090.obj_size = polygon_size;
    loaded = load_resource_list(&data_hspr0_0_dat_sprite2_005a4c10);
  }
  else if (set == 1) {
    _BScreen_sprite_005a5630.obj_size = screen_size;
    _PolyPool_sprite1_005a5750.obj_size = polygon_size;
    loaded = load_resource_list(&data_hspr0_0_dat_sprite_005a52d0);
  }
  if (loaded == 0) {
    return 0;
  }
  DAT_0059c76c = (char)set;
  polypool_mem_ptr_2 = big_temp_buffer;
  polypool_mem_end_2 = big_temp_buffer + 0xc8000 - 0x46;
  set_resolution_class();
  layout_statistics();
  lay_out_message_box();
  if (((draw_mode == 2) || (draw_mode == 1)) || (_DAT_0089c6c3 != 0)) {
    horizon = (short)surface_mem_height;
  }
  else {
    horizon = vconfig_struct_0088f004.horizon_row;
    if (horizon < 0) {
      horizon = 0;
    }
    if ((short)surface_mem_height < horizon) {
      horizon = (short)surface_mem_height;
    }
  }
  surface_mem_offset = (short)surface_mem_index * horizon;
  set_message_tab_size();
  loaded = load_person_sprites();
  if (loaded != 0) {
    set_global_resources(1);
  }
  spell_shots_moved = 1;
  DAT_0089bb87 = 0;
  return loaded;
}
