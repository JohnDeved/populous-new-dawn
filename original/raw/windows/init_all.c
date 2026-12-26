#include "../original.h"

// 004a4f70
/* Set up everything after the options and texts are known, up to the main menu. The first level is
   loaded too, and what it leaves behind can be seen in the next one. Left out: windows, network,
   video, sound, keyboard, fonts, and the pictures of the star map */

undefined4 init_all(void)

{
  set_startup_defaults();
  load_resource_list(&data_point0_0_dat_sprite);
  palette_global_3 = (uint)pal0_mem;
  set_landscape_file_names(0);
  set_model_file_names(0);
  load_landscape_palette();
  init_vconfig_struct_array();
  init_globe_presets();
  init_vconfig();
  vconfig_index = get_vconfig_index(640,480);
  apply_view_preset();
  game_state.tribe_count = menu_tribe_count;
  game_state.tribes_in_level = menu_tribe_count;
  clear_level_state();
  reset_help_topic();
  reset_demo_files();
  clear_cell_categories();
  reset_tribe_names();
  count_quick_options();
  init_object_table();
  number_objects();
  number_tribes();
  rebuild_object_lists();
  init_bl320_consts();
  reset_creation_args();
  if (load_hsp_spcdat_objective() == 0) {
    exit_program(0);
  }
  load_ring_search_table();
  clear_buffer_6513e0();
  load_shapes();
  read_levels_const();
  reset_land_drawing();
  count_building_buttons();
  clear_order_queues();
  init_tribes();
  clear_orders();
  clear_routes();
  create_resting_slots();
  create_sermon_seats();
  fill_worship_offsets();
  clear_selected_spell();
  start_campaign_level_direct();
  load_star_map_data();
  vconfig_index = get_vconfig_index((short)screen_width,(short)screen_height);
  apply_view_preset();
  set_resolution_class();
  update_horizon();
  reset_tribe_camera(game_state.tribes + player_tribe);
  apply_view_preset();
  layout_statistics();
  reset_globe();
  init_hud();
  set_draw_mode(draw_mode,0);
  set_interface_state(7,7,1,0);
  game_state.game_flags = game_state.game_flags | 1;
  PART(campaign_record,5008,4) = PART(campaign_record,5008,4) | 0x100;
  load_level_flags = load_level_flags | 0x80000;
  clear_landscape_texture_ptr();
  load_smoke_offsets();
  return 1;
}
