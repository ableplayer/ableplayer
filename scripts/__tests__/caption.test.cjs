const $ = require('jquery');
const AblePlayer = require('../../build/ableplayer.js');

test('the final caption appears and is announced once with spoken captions on', () => {
  const player = Object.create(AblePlayer.prototype);
  const { cues } = player.parseWebVTT({
    src: 'captions.vtt',
    text: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nStart\n\n00:00:02.000 --> 00:00:04.000\nFinish\n',
  });
  Object.assign(player, {
    captionsOn: true,
    speechEnabled: true,
    prefCaptionsSpeak: 1,
    currentCaption: -1,
    selectedCaptions: { cues },
    $captionsWrapper: $('<div>'),
    $captionsDiv: $('<div>'),
    announceText: jest.fn(),
  });

  player.updateCaption(0.25);
  expect(player.$captionsDiv.text().trim()).toBe('Start');
  player.announceText.mockClear();

  player.updateCaption(2.25);
  player.updateCaption(2.5);
  expect(player.$captionsDiv.text().trim()).toBe('Finish');
  expect(player.announceText).toHaveBeenCalledTimes(1);
  expect(player.announceText.mock.calls[0][1].trim()).toBe('Finish');
});
