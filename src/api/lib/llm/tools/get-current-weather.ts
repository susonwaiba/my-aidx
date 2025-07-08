import { ChatCompletionTool } from 'openai/resources'

export const getCurrentWeatherTool: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'get_current_weather',
    description: 'Get current temperature for provided coordinates in celsius.',
    parameters: {
      type: 'object',
      properties: {
        latitude: {
          type: 'number',
          description: 'Latitude of the location.',
        },
        longitude: {
          type: 'number',
          description: 'Longitude of the location.',
        },
      },
      required: ['latitude', 'longitude'],
      additionalProperties: false,
    },
    strict: true,
  },
}

export type GetCurrentWeatherArgs = {
  latitude: number
  longitude: number
}

export const getCurrentWeather = async ({
  latitude,
  longitude,
}: GetCurrentWeatherArgs): Promise<string> => {
  console.log('getCurrentWeather->called->', { latitude, longitude })
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m`
  )
  const data = await response.json()
  return `Current weather is ${data?.current?.temperature_2m ?? 'NA'}°C, ${
    data?.current?.wind_speed_10m ?? 'NA'
  } m/s`
}
