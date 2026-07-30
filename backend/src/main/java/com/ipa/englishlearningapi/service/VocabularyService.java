package com.ipa.englishlearningapi.service;

import com.ipa.englishlearningapi.dto.VocabularyResponse;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Random;


@Service
public class VocabularyService {


    private final List<VocabularyResponse> words = List.of(

            new VocabularyResponse(
                    "mouth",
                    "/maʊθ/",
                    "miệng",
                    "Open your mouth.",
                    "Mở miệng ra."
            ),

            new VocabularyResponse(
                    "painting",
                    "/ˈpeɪntɪŋ/",
                    "vẽ tranh",
                    "I enjoy painting.",
                    "Tôi thích vẽ tranh."
            )

    );


    public VocabularyResponse randomWord(){

        Random random = new Random();

        return words.get(
                random.nextInt(words.size())
        );
    }
}