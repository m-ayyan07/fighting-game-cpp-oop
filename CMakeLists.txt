cmake_minimum_required(VERSION 3.16)
project(FighterArena CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(SFML 3 REQUIRED COMPONENTS Graphics Audio)

add_executable(FighterArena
    src/main.cpp
    src/Fighter.cpp
    src/Game.cpp
)

target_include_directories(FighterArena PRIVATE include)
target_link_libraries(FighterArena PRIVATE SFML::Graphics SFML::Audio)

add_custom_target(copy_assets ALL
    COMMAND ${CMAKE_COMMAND} -E rm -rf "${CMAKE_CURRENT_BINARY_DIR}/assets"
    COMMAND ${CMAKE_COMMAND} -E copy_directory "${CMAKE_CURRENT_SOURCE_DIR}/assets" "${CMAKE_CURRENT_BINARY_DIR}/assets"
)
add_dependencies(FighterArena copy_assets)
