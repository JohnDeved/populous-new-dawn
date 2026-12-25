#include "../original.h"

// 0041cee0
/* Step the globe's recentring, transition and drag. The original then draws it, which happens
   outside. globe_tex_struct holds its centre on the screen, its size and the map point there */
void draw_globe(void)
{
  T_tex_struct_1 *globe = &globe_tex_struct;
  if (globe_recentre_left) {  // frames left on the way to a clicked cell
    int32_t x, y;
    globe_recentre_left--;
    tex_struct_get_x_y(globe, &x, &y);
    move_star_layers(globe, x + globe_coord_centre_x, y + globe_coord_centre_y, 0, 0, 0x800);
    if ((int8_t)transition_pictures / 2 == globe_recentre_left) begin_globe_return(0, 14);
  }
  if (globe_rolls == 1) step_globe_morph();

  // The disc shows 20480 units of the map from its middle to its edge
  int left = panel_width(), size = (int16_t)screen_height * 4 / 10;
  globe->width_half = ((int16_t)screen_width - left >> 1) + left;
  globe->height_half = (int16_t)screen_height >> 1;
  globe->sqr = 1600;
  globe->sqrt = size * 80;
  globe->sqr_rel = size;
  globe->sqrt_rel = 20480;
  step_globe_drag(globe, screen_coord_3_x, screen_coord_3_y);

  DAT_0059bc0c += _DAT_0059bc10;
  if (DAT_0059bc0c < 0 || DAT_0059bc0c > 0x100) {
    DAT_0059bc0c = DAT_0059bc0c < 0 ? 0 : 0x100;
    _DAT_0059bc10 = 0;
  }
  globe->scale_coords_size = DAT_0059bc0c;  // how flat it is
  game_state.tribes[player_tribe].camera_x = globe->x;
  game_state.tribes[player_tribe].camera_y = globe->y;
}
