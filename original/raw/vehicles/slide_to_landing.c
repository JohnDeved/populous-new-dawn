#include "../original.h"

// 00466fc0
/* Move a vehicle one small step towards its landing place */

undefined1 slide_to_landing(T_vehicle *vehicle,int distance)

{
  T_coords_xy landing;
  T_position position;
  uint dx;
  uint dy;
  ushort angle;

  if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
    find_boat_landing((T_object *)vehicle,(undefined4 *)&vehicle->x,(undefined4 *)&landing);
  }
  else {
    find_balloon_landing(vehicle,(uint *)&vehicle->x,(uint *)&landing);
  }
  landing.x = (landing.x & 0xfe00) + 0x100;
  landing.y = (landing.y & 0xfe00) + 0x100;
  if ((vehicle->x == (ushort)landing.x) && (vehicle->y == (ushort)landing.y)) {
    return 0;
  }
  vehicle->navigation_flags = vehicle->navigation_flags | 0x8000;
  if ((ABS((int)landing.x - (int)(short)vehicle->x) < distance + 1) &&
      (ABS((int)landing.y - (int)(short)vehicle->y) < distance + 1)) {
    position.x = landing.x;
    position.y = landing.y;
  }
  else {
    position.x = vehicle->x;
    position.y = vehicle->y;
    position.height = vehicle->height;
    dx = (uint)(ushort)(landing.x - vehicle->x);
    dy = (uint)(ushort)(landing.y - vehicle->y);
    if (0x7fff < dx) {
      dx = dx - 0x10000;
    }
    if (0x7fff < dy) {
      dy = dy - 0x10000;
    }
    angle = calc_angle(dx,-dy);
    move_by_angle(&position,angle & 0x7ff,(short)distance);
  }
  position.height = vehicle->height;
  vehicle->flags3 = vehicle->flags3 & 0xfffffeff;
  move_object((T_object *)vehicle,&position);
  vehicle->flags3 = vehicle->flags3 | 0x100;
  return 1;
}
